package com.amandita.Sale;

import com.amandita.customer.Address;
import com.amandita.customer.Customer;
import com.amandita.customer.CustomerDao;
import com.amandita.product.Product;
import com.amandita.product.ProductDao;
import com.amandita.product.ProductVariation;
import com.amandita.store.Store;
import com.amandita.store.StoreDao;
import com.amandita.store.StorePlan;
import com.amandita.store.LocalDeliveryService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.transaction.Transactional;
import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AsaasCheckoutService {

    private final ProductDao productDao;
    private final SaleDao saleDao;
    private final CustomerDao customerDao;
    private final StoreDao storeDao;
    private final LocalDeliveryService localDeliveryService;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String asaasBaseUrl;
    private final String asaasApiKey;
    private final String asaasWebhookToken;
    private final String returnBaseUrl;

    public AsaasCheckoutService(ProductDao productDao,
                                SaleDao saleDao,
                                CustomerDao customerDao,
                                StoreDao storeDao,
                                LocalDeliveryService localDeliveryService,
                                ObjectMapper objectMapper,
                                @Value("${asaas.base-url}") String asaasBaseUrl,
                                @Value("${asaas.api-key}") String asaasApiKey,
                                @Value("${asaas.webhook-token:}") String asaasWebhookToken,
                                @Value("${asaas.return-base-url}") String returnBaseUrl) {
        this.productDao = productDao;
        this.saleDao = saleDao;
        this.customerDao = customerDao;
        this.storeDao = storeDao;
        this.localDeliveryService = localDeliveryService;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newHttpClient();
        this.asaasBaseUrl = asaasBaseUrl.replaceAll("/+$", "");
        this.asaasApiKey = asaasApiKey;
        this.asaasWebhookToken = asaasWebhookToken;
        this.returnBaseUrl = returnBaseUrl;
    }

    @Transactional(rollbackOn = Exception.class)
    public AsaasCheckoutResponse createCheckout(AsaasCheckoutRequest request, Long storeId, String authenticatedEmail)
            throws IOException, InterruptedException {
        if (StringUtils.isBlank(asaasApiKey)) {
            throw new IllegalStateException("ASAAS_API_KEY não configurada.");
        }
        if (StringUtils.isBlank(asaasWebhookToken)) {
            throw new IllegalStateException("ASAAS_WEBHOOK_TOKEN não configurado.");
        }
        if (request == null || request.saleRequest() == null) throw new IllegalArgumentException("Carrinho vazio.");
        Store store = storeDao.findById(storeId).orElseThrow(() -> new IllegalArgumentException("Loja não identificada"));
        if (store.getPlan() != StorePlan.COMPLETE) {
            throw new IllegalStateException("O plano Grátis aceita pedidos pelo WhatsApp, sem checkout online.");
        }
        if (StringUtils.isBlank(store.getAsaasWalletId())) {
            throw new IllegalStateException("Esta loja ainda não configurou os recebimentos Asaas.");
        }
        Sale sale = createPendingSaleForProvider(request.saleRequest(), storeId, authenticatedEmail, "ASAAS");
        Customer customer = sale.getCustomer();

        String asaasCustomerId = createOrGetCustomer(customer);
        Map<String, Object> payload = buildAsaasPayload(request, sale, customer, store, asaasCustomerId);
        String body = objectMapper.writeValueAsString(payload);

        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(URI.create(asaasBaseUrl + "/checkouts"))
                .header("accept", "application/json")
                .header("content-type", "application/json")
                .header("access_token", asaasApiKey)
                .header("User-Agent", "Amandita/1.0.0")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();

        HttpResponse<String> response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalArgumentException("Erro ao criar checkout Asaas: " + response.body());
        }

        JsonNode root = objectMapper.readTree(response.body());
        String checkoutId = root.path("id").asText(null);
        if (StringUtils.isBlank(checkoutId)) {
            throw new IllegalArgumentException("Resposta do Asaas sem id de checkout.");
        }

        sale.setPreferenceId(checkoutId);
        saleDao.insertSale(sale);

        return new AsaasCheckoutResponse(
                sale.getId(),
                checkoutId,
                checkoutBaseUrl() + "/checkoutSession/show?id=" + checkoutId
        );
    }

    @Transactional(rollbackOn = Exception.class)
    public Sale createPendingSaleForProvider(SaleRequest saleRequest, Long storeId, String authenticatedEmail,
                                            String provider) {
        return createPendingSaleForProvider(saleRequest, storeId, authenticatedEmail, provider, null);
    }

    @Transactional(rollbackOn = Exception.class)
    public Sale createPendingSaleForProvider(SaleRequest saleRequest, Long storeId, String authenticatedEmail,
                                            String provider, String guestAccessToken) {
        if (saleRequest == null || saleRequest.getSaleItemRequests() == null || saleRequest.getSaleItemRequests().isEmpty()) {
            throw new IllegalArgumentException("Carrinho vazio.");
        }
        Store store = storeDao.findById(storeId)
                .orElseThrow(() -> new IllegalArgumentException("Loja não identificada"));
        Customer customer = null;
        GuestCustomerDetails guest = null;
        if (StringUtils.isNotBlank(authenticatedEmail)) {
            if (!StringUtils.equalsIgnoreCase(authenticatedEmail, saleRequest.getCustomerEmail())) {
                throw new IllegalArgumentException("Cliente autenticado não corresponde ao pedido.");
            }
            customer = customerDao.selectUserByEmailByStore(authenticatedEmail, storeId)
                    .orElseThrow(() -> new IllegalArgumentException("Cliente não encontrado."));
        } else {
            guest = validateGuestCustomer(saleRequest.getGuestCustomer());
            if (!StringUtils.equalsIgnoreCase(guest.email(), saleRequest.getCustomerEmail())) {
                throw new IllegalArgumentException("O e-mail do pedido não corresponde aos dados do comprador.");
            }
            if (StringUtils.isBlank(guestAccessToken)) {
                throw new IllegalArgumentException("Não foi possível criar o acesso seguro ao pedido.");
            }
        }
        Sale sale = buildPendingSale(saleRequest, customer, store, provider);
        if (guest != null) {
            sale.setGuestName(guest.name().trim());
            sale.setGuestEmail(guest.email().trim().toLowerCase(java.util.Locale.ROOT));
            sale.setGuestPhone(guest.phone().replaceAll("\\D", ""));
            sale.setGuestCpf(guest.cpf().replaceAll("\\D", ""));
            sale.setGuestAccessTokenHash(hashGuestAccessToken(guestAccessToken));
        }
        GuestShippingAddress address = saleRequest.getGuestShippingAddress();
        if (address != null && Boolean.TRUE.equals(sale.getShipment())) {
            sale.setShippingZip(address.zip().replaceAll("\\D", ""));
            sale.setShippingAddressStreet(address.street().trim());
            sale.setShippingAddressNumber(address.number());
            sale.setShippingAddressDistrict(address.district().trim());
            sale.setShippingAddressCity(address.city().trim());
            sale.setShippingAddressState(address.state().trim().toUpperCase(java.util.Locale.ROOT));
            sale.setShippingAddressReference(StringUtils.trimToNull(address.reference()));
        }
        return saleDao.insertSale(sale);
    }

    private GuestCustomerDetails validateGuestCustomer(GuestCustomerDetails guest) {
        if (guest == null || StringUtils.isAnyBlank(guest.name(), guest.email(), guest.phone(), guest.cpf())) {
            throw new IllegalArgumentException("Informe nome, e-mail, telefone e CPF para continuar como convidado.");
        }
        String email = guest.email().trim();
        String phone = guest.phone().replaceAll("\\D", "");
        String cpf = guest.cpf().replaceAll("\\D", "");
        if (guest.name().trim().length() > 255 || email.length() > 255
                || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new IllegalArgumentException("Confira o nome e o e-mail informados.");
        }
        if (phone.length() < 10 || phone.length() > 15) {
            throw new IllegalArgumentException("Informe um telefone com DDD para contato sobre o pedido.");
        }
        if (!GuestCustomerDetails.isValidCpf(cpf)) throw new IllegalArgumentException("Informe um CPF válido.");
        return new GuestCustomerDetails(guest.name().trim(), email, phone, cpf);
    }

    private String hashGuestAccessToken(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("Não foi possível proteger o acesso ao pedido.", exception);
        }
    }

    @Transactional
    public void processWebhook(String payload) throws IOException {
        JsonNode root = objectMapper.readTree(payload);
        String event = root.path("event").asText();
        JsonNode checkout = root.path("checkout");
        String externalReference = firstText(
                checkout.path("externalReference"),
                root.path("externalReference"),
                checkout.path("payment").path("externalReference")
        );
        String checkoutId = firstText(
                checkout.path("id"),
                root.path("checkoutId"),
                root.path("checkout").path("id")
        );

        if (StringUtils.isBlank(externalReference) && StringUtils.isBlank(checkoutId)) {
            return;
        }

        Sale sale = StringUtils.isNotBlank(externalReference)
                ? saleDao.findByIdForUpdate(Long.valueOf(externalReference))
                    .orElseThrow(() -> new IllegalArgumentException("Venda não encontrada: " + externalReference))
                : saleDao.findByPreferenceIdForUpdate(checkoutId)
                    .orElseThrow(() -> new IllegalArgumentException("Venda não encontrada para checkout: " + checkoutId));

        if ("CHECKOUT_PAID".equals(event)) {
            if ("PENDENTE".equals(sale.getStatus())) {
                sale.setStatus("APROVADO");
                sale.setPaymentId(firstText(
                        checkout.path("payment").path("id"),
                        root.path("payment").path("id"),
                        root.path("paymentId"),
                        checkout.path("paymentId"),
                        checkout.path("id")
                ));
                decrementStock(sale);
                saleDao.insertSale(sale);
            }
        } else if ("CHECKOUT_CANCELED".equals(event) || "CHECKOUT_EXPIRED".equals(event)) {
            if ("PENDENTE".equals(sale.getStatus())) {
                sale.setStatus("CANCELADO");
                saleDao.insertSale(sale);
            }
        }
    }

    private Sale buildPendingSale(SaleRequest saleRequest, Customer customer, Store store, String provider) {
        Sale sale = new Sale();
        List<SaleItem> saleItems = new ArrayList<>();
        int subtotalInCents = 0;

        for (SaleItemRequest itemRequest : saleRequest.getSaleItemRequests()) {
            if (itemRequest == null || itemRequest.getProductId() == null
                    || itemRequest.getQuantity() == null || itemRequest.getQuantity() <= 0) {
                throw new IllegalArgumentException("Revise os produtos e quantidades do carrinho.");
            }
            Product product = productDao.selectProductByIdAndStore(itemRequest.getProductId(), store.getId())
                    .orElseThrow(() -> new IllegalArgumentException("Produto não encontrado: " + itemRequest.getProductId()));
            if (!product.isPublished()) {
                throw new IllegalArgumentException("Este produto não está publicado para venda.");
            }

            ProductVariation variation = null;
            int unitPrice = product.getPrice();
            int availableQuantity = product.getQuantity();

            if (itemRequest.getVariationId() != null) {
                variation = product.getVariations().stream()
                        .filter(item -> !item.isArchived() && itemRequest.getVariationId().equals(item.getId()))
                        .findFirst()
                        .orElseThrow(() -> new IllegalArgumentException("Variação não encontrada: " + itemRequest.getVariationId()));
                unitPrice = variation.getPrice();
                availableQuantity = variation.getQuantity();
            }

            if (availableQuantity < itemRequest.getQuantity()) {
                throw new IllegalArgumentException("Estoque insuficiente para " + product.getName());
            }

            int finalUnitPrice = applyPromo(unitPrice, variation != null ? variation.getPromo() : product.getPromo());
            SaleItem saleItem = new SaleItem();
            saleItem.setSale(sale);
            saleItem.setProduct(product);
            saleItem.setVariation(variation);
            saleItem.setQuantity(itemRequest.getQuantity());
            saleItem.setPrice(finalUnitPrice);
            saleItems.add(saleItem);

            subtotalInCents += finalUnitPrice * itemRequest.getQuantity();
        }

        String requestedMethod = StringUtils.defaultIfBlank(
                saleRequest.getShippingMethod(), inferShippingMethod(
                        saleRequest.getShippingFee() == null ? 0 : saleRequest.getShippingFee().intValue(), store));
        boolean guestDelivery = "local_delivery".equals(requestedMethod)
                || requestedMethod.startsWith("melhor_envio:");
        if (guestDelivery && (customer == null || saleRequest.getGuestShippingAddress() != null)) {
            validateGuestShippingAddress(saleRequest.getGuestShippingAddress(), saleRequest.getShippingZip());
        }

        if ("local_delivery".equals(requestedMethod) && customer != null
                && saleRequest.getGuestShippingAddress() == null) {
            String requestedZip = saleRequest.getShippingZip() == null ? "" : saleRequest.getShippingZip().replaceAll("\\D", "");
            boolean belongsToCustomer = customer.getAddresses() != null && customer.getAddresses().stream()
                    .anyMatch(saved -> saved.getZip() != null && requestedZip.equals(saved.getZip().replaceAll("\\D", "")));
            if (!belongsToCustomer) {
                throw new IllegalArgumentException("O CEP de entrega deve corresponder a um endereço salvo na sua conta.");
            }
        }

        int shippingFee = resolveShippingFee(saleRequest, store, subtotalInCents);
        int totalInCents = subtotalInCents + shippingFee;

        // Sale totals are stored in integer cents, matching product and sale-item prices.
        sale.setTotalPrice((double) totalInCents);
        sale.setSaleItems(saleItems);
        sale.setCustomer(customer);
        String chosenMethod = StringUtils.defaultIfBlank(saleRequest.getShippingMethod(), inferShippingMethod(
                saleRequest.getShippingFee() == null ? 0 : saleRequest.getShippingFee().intValue(), store));
        sale.setShipment("local_delivery".equals(chosenMethod) || chosenMethod.startsWith("melhor_envio:"));
        sale.setShippingMethod(chosenMethod);
        sale.setShippingFee(shippingFee);
        sale.setShippingZip(saleRequest.getShippingZip());
        if (customer != null && customer.getAddresses() != null) {
            customer.getAddresses().stream().findFirst().ifPresent(sale::snapshotShippingAddress);
        }
        sale.setShippingQuote(saleRequest.getShippingQuote());
        sale.setPaymentMethod(provider);
        sale.setStore(store);
        sale.setStatus("PENDENTE");
        return sale;
    }

    private void validateGuestShippingAddress(GuestShippingAddress address, String requestedZip) {
        if (address == null || StringUtils.isAnyBlank(address.zip(), address.street(), address.district(),
                address.city(), address.state()) || address.number() == null || address.number() <= 0) {
            throw new IllegalArgumentException("Informe o endereço completo para calcular e receber a entrega.");
        }
        String addressZip = address.zip().replaceAll("\\D", "");
        if (addressZip.length() != 8 || !StringUtils.equals(addressZip,
                requestedZip == null ? "" : requestedZip.replaceAll("\\D", ""))) {
            throw new IllegalArgumentException("O CEP do endereço não corresponde ao CEP usado no frete.");
        }
        if (!address.state().trim().matches("(?i)^[a-z]{2}$")) {
            throw new IllegalArgumentException("Informe a UF do endereço com duas letras.");
        }
    }

    private int resolveShippingFee(SaleRequest saleRequest, Store store, int subtotalInCents) {
        int requestedFee = saleRequest.getShippingFee() == null
                ? 0
                : Math.max(saleRequest.getShippingFee().intValue(), 0);
        String shippingMethod = StringUtils.defaultIfBlank(saleRequest.getShippingMethod(), inferShippingMethod(requestedFee, store));

        if ("pickup".equals(shippingMethod)) {
            if (Boolean.FALSE.equals(store.getPickupEnabled())) {
                throw new IllegalArgumentException("Retirada não está disponível para esta loja.");
            }
            var address = store.getPickupAddress();
            if (address == null || StringUtils.isAnyBlank(address.zip(), address.street(), address.number(),
                    address.district(), address.city())) {
                throw new IllegalArgumentException("A loja ainda não configurou o endereço para retirada.");
            }
            return 0;
        }

        if (shippingMethod.startsWith("melhor_envio:")) {
            if (!store.isMelhorEnvioAvailable()) {
                throw new IllegalArgumentException("O Melhor Envio não está disponível para esta loja.");
            }
            if (StringUtils.isBlank(saleRequest.getShippingZip())) {
                throw new IllegalArgumentException("Informe um endereço de entrega para calcular o frete.");
            }
            return requestedFee;
        }

        if (!"local_delivery".equals(shippingMethod)) {
            throw new IllegalArgumentException("Forma de entrega inválida.");
        }
        if (Boolean.FALSE.equals(store.getLocalDeliveryEnabled())) {
            throw new IllegalArgumentException("Entrega local não está disponível para esta loja.");
        }

        try {
            var quote = localDeliveryService.quote(store, saleRequest.getShippingZip(), subtotalInCents);
            if (!quote.available() || quote.fee() == null) {
                throw new IllegalArgumentException(StringUtils.defaultIfBlank(quote.message(), "Este endereço está fora da área de entrega da loja."));
            }
            return quote.fee();
        } catch (IOException | InterruptedException exception) {
            if (exception instanceof InterruptedException) Thread.currentThread().interrupt();
            throw new IllegalArgumentException("Não foi possível calcular a entrega agora. Tente novamente.");
        }
    }

    private String inferShippingMethod(int requestedFee, Store store) {
        if (requestedFee > 0) {
            return "local_delivery";
        }
        if (Boolean.FALSE.equals(store.getPickupEnabled()) && !Boolean.FALSE.equals(store.getLocalDeliveryEnabled())) {
            return "local_delivery";
        }
        return "pickup";
    }

    private Map<String, Object> buildAsaasPayload(AsaasCheckoutRequest request, Sale sale, Customer customer, Store store, String asaasCustomerId) {
        String baseUrl = StringUtils.defaultIfBlank(returnBaseUrl, "https://" + store.getDomain())
                .replaceAll("/+$", "");

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("billingTypes", List.of("PIX", "CREDIT_CARD"));
        payload.put("chargeTypes", List.of("DETACHED", "INSTALLMENT"));
        payload.put("minutesToExpire", 60);
        payload.put("externalReference", String.valueOf(sale.getId()));
        payload.put("callback", Map.of(
                "cancelUrl", baseUrl + "/checkout",
                "expiredUrl", baseUrl + "/checkout",
                "successUrl", baseUrl + "/success?provider=asaas&saleId=" + sale.getId()
        ));
        payload.put("items", buildItems(sale));
        payload.put("installment", Map.of("maxInstallmentCount", 6));
        payload.put("customer", asaasCustomerId);
        if (StringUtils.isNotBlank(store.getAsaasWalletId())) {
            payload.put("splits", List.of(Map.of(
                    "walletId", store.getAsaasWalletId(),
                    "percentualValue", 100
            )));
        }
        return payload;
    }

    private String createOrGetCustomer(Customer customer) throws IOException, InterruptedException {
        Map<String, Object> payload = buildCustomerData(customer);
        String body = objectMapper.writeValueAsString(payload);

        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(URI.create(asaasBaseUrl + "/customers"))
                .header("accept", "application/json")
                .header("content-type", "application/json")
                .header("access_token", asaasApiKey)
                .header("User-Agent", "Amandita/1.0.0")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();

        HttpResponse<String> response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalArgumentException("Erro ao criar cliente Asaas: " + response.body());
        }

        JsonNode root = objectMapper.readTree(response.body());
        String customerId = root.path("id").asText(null);
        if (StringUtils.isBlank(customerId)) {
            throw new IllegalArgumentException("Resposta do Asaas sem id de cliente.");
        }
        return customerId;
    }

    private List<Map<String, Object>> buildItems(Sale sale) {
        List<Map<String, Object>> items = new ArrayList<>();
        for (SaleItem saleItem : sale.getSaleItems()) {
            String variationLabel = saleItem.getVariation() != null && saleItem.getVariation().getOptions() != null
                    ? String.join(" / ", saleItem.getVariation().getOptions().values())
                    : "";
            String name = StringUtils.isBlank(variationLabel)
                    ? saleItem.getProduct().getName()
                    : saleItem.getProduct().getName() + " - " + variationLabel;

            items.add(Map.of(
                    "name", name,
                    "description", truncate(StringUtils.defaultIfBlank(saleItem.getProduct().getDescription(), name), 150),
                    "quantity", saleItem.getQuantity(),
                    "value", centsToReais(saleItem.getPrice())
            ));
        }
        int itemSubtotal = sale.getSaleItems().stream()
                .mapToInt(item -> item.getPrice() * item.getQuantity())
                .sum();
        int totalInCents = BigDecimal.valueOf(sale.getTotalPrice())
                .setScale(0, RoundingMode.HALF_UP)
                .intValue();
        int shippingInCents = totalInCents - itemSubtotal;
        if (shippingInCents > 0) {
            items.add(Map.of(
                    "name", "Frete",
                    "description", "Entrega local",
                    "quantity", 1,
                    "value", centsToReais(shippingInCents)
            ));
        }
        return items;
    }

    private String truncate(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, maxLength);
    }

    private Map<String, Object> buildCustomerData(Customer customer) {
        Map<String, Object> customerData = new LinkedHashMap<>();
        customerData.put("name", customer.getName());
        customerData.put("cpfCnpj", onlyDigits(customer.getCpf()));
        customerData.put("email", customer.getEmail());
        customerData.put("phone", onlyDigits(customer.getPhone()));

        Address address = customer.getAddresses().stream().findFirst().orElse(null);
        if (address != null) {
            customerData.put("address", address.getStreet());
            customerData.put("addressNumber", String.valueOf(address.getNumber()));
            customerData.put("postalCode", onlyDigits(address.getZip()));
            customerData.put("province", address.getDistrict());
        }
        return customerData;
    }

    private void decrementStock(Sale sale) {
        if (sale.isStockDecremented()) return;
        for (SaleItem saleItem : sale.getSaleItems()) {
            if (saleItem.getVariation() != null) {
                ProductVariation variation = saleItem.getVariation();
                variation.setQuantity(Math.max(variation.getQuantity() - saleItem.getQuantity(), 0));
                productDao.updateProduct(saleItem.getProduct());
            } else {
                Product product = saleItem.getProduct();
                product.setQuantity(Math.max(product.getQuantity() - saleItem.getQuantity(), 0));
                productDao.updateProduct(product);
            }
        }
        sale.setStockDecremented(true);
    }

    private int applyPromo(int price, Integer promo) {
        if (promo == null || promo <= 0) {
            return price;
        }
        return BigDecimal.valueOf(price)
                .multiply(BigDecimal.valueOf(100L - promo))
                .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP)
                .intValue();
    }

    private BigDecimal centsToReais(int cents) {
        return BigDecimal.valueOf(cents)
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    }

    private String onlyDigits(String value) {
        return value == null ? "" : value.replaceAll("\\D", "");
    }

    private String firstText(JsonNode... nodes) {
        for (JsonNode node : nodes) {
            if (node != null && !node.isMissingNode() && !node.isNull() && StringUtils.isNotBlank(node.asText())) {
                return node.asText();
            }
        }
        return null;
    }

    private String checkoutBaseUrl() {
        return asaasBaseUrl.contains("sandbox")
                ? "https://sandbox.asaas.com"
                : "https://asaas.com";
    }
}
