package com.amandita.customer;

import com.amandita.exception.DuplicateResourceException;
import com.amandita.exception.RequestValidationException;
import com.amandita.exception.ResourceNotFoundException;
import com.amandita.s3.S3Buckets;
import com.amandita.s3.ImageStore;
import com.amandita.store.Store;
import com.amandita.store.StoreDao;
import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.client.RestClientException;
import java.net.URI;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class CustomerService {

    private final CustomerDao customerDao;
    private final CustomerDTOMapper customerDTOMapper;
    private final PasswordEncoder passwordEncoder;
    private final ImageStore imageStore;
    private final S3Buckets s3Buckets;
    private final StoreDao storeDao;

    public CustomerService(@Qualifier("jpa") CustomerDao customerDao,
                           CustomerDTOMapper customerDTOMapper,
                           PasswordEncoder passwordEncoder,
                           ImageStore imageStore,
                           S3Buckets s3Buckets,
                           StoreDao storeDao) {
        this.customerDao = customerDao;
        this.customerDTOMapper = customerDTOMapper;
        this.passwordEncoder = passwordEncoder;
        this.imageStore = imageStore;
        this.s3Buckets = s3Buckets;
        this.storeDao = storeDao;
    }

    public List<CustomerDTO> getAllCustomersByStore(Long storeId) {
        return customerDao.selectAllCustomersByStore(storeId)
                .stream()
                .map(customerDTOMapper)
                .collect(Collectors.toList());
    }

    public CustomerDTO getCustomer(Integer id) {
        return customerDao.selectCustomerById(id)
                .map(customerDTOMapper)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "customer with id [%s] not found".formatted(id)
                ));
    }

    public CustomerDTO getCustomerByIdAndStore(Integer id, Long storeId) {
        return customerDao.selectCustomerByIdAndStore(id, storeId)
                .map(customerDTOMapper)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "customer with id [%s] not found in this store".formatted(id)
                ));
    }

    public CustomerDTO getCustomerByEmailByStore(String email, Long storeId) {
        return customerDao.selectUserByEmailByStore(email, storeId)
                .or(() -> customerDao.selectCustomerByEmailByStore(email, storeId))
                .map(customerDTOMapper)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "customer with email [%s] not found".formatted(email)
                ));
    }

    public CustomerDTO findCustomerByCpfByStore(String cpf, Long storeId) {
        return customerDao.selectUserByCpfByStore(cpf, storeId)
                .map(customerDTOMapper)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "customer with cpf [%s] not found".formatted(cpf)
                ));
    }

    public Customer addCustomer(CustomerRegistrationRequest customerRegistrationRequest, Long storeId) {
        // check if email exists
        String email = customerRegistrationRequest.email();

        if (StringUtils.isBlank(email)) {
            throw new ResourceNotFoundException("Email não pode ser vazio.");
        }

        if (customerDao.existsCustomerByEmailByStore(email, storeId)) {
            throw new DuplicateResourceException(
                    "Já existe um usuário cadastrado com esse email. Tente fazer login ou cadastre um novo email."
            );
        }

        Address address = new Address(
                customerRegistrationRequest.zip(),
                customerRegistrationRequest.street(),
                customerRegistrationRequest.number(),
                customerRegistrationRequest.district(),
                customerRegistrationRequest.city(),
                customerRegistrationRequest.reference()
        );
        address.setState(customerRegistrationRequest.state());

        Customer customer = new Customer(
                customerRegistrationRequest.name(),
                customerRegistrationRequest.email(),
                customerRegistrationRequest.password() != null ?
                        passwordEncoder.encode(customerRegistrationRequest.password()) :
                        null,
                customerRegistrationRequest.age() != null ?
                        customerRegistrationRequest.age() : 18,
                customerRegistrationRequest.gender() != null ?
                        customerRegistrationRequest.gender() : Gender.FEMALE,
                customerRegistrationRequest.phone(),
                customerRegistrationRequest.cpf());
        customer.addAddress(address);

        Store store = storeDao.findById(storeId)
                .orElseThrow(() -> new IllegalArgumentException("Loja não identificada"));
        customer.setStore(store);

        Customer savedCustomer = customerDao.insertCustomer(customer);
        customerDao.addRoleToCustomerInStore(savedCustomer, storeId, "ROLE_USER");
        savedCustomer.setEffectiveRoles(customerDao.selectRolesByCustomerAndStore(savedCustomer.getId(), storeId));
        return savedCustomer;
    }

    public void deleteCustomerById(Integer customerId) {
        checkIfCustomerExistsOrThrow(customerId);
        customerDao.deleteCustomerById(customerId);
    }

    public void deleteCustomerByIdAndStore(Integer customerId, Long storeId) {
        customerDao.selectCustomerByIdAndStore(customerId, storeId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "customer with id [%s] not found in this store".formatted(customerId)
                ));
        customerDao.deleteCustomerById(customerId);
    }

    private void checkIfCustomerExistsOrThrow(Integer customerId) {
        if (!customerDao.existsCustomerById(customerId)) {
            throw new ResourceNotFoundException(
                    "customer with id [%s] not found".formatted(customerId)
            );
        }
    }

    public void updateCustomer(Integer customerId,
                               CustomerUpdateRequest updateRequest) {

        Customer customer = customerDao.selectCustomerById(customerId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "customer with id [%s] not found".formatted(customerId)
                ));

        boolean changes = false;

        if (updateRequest.name() != null && !updateRequest.name().equals(customer.getName())) {
            customer.setName(updateRequest.name());
            changes = true;
        }

        if (updateRequest.email() != null && !updateRequest.email().equals(customer.getEmail())) {
            Long storeId = customer.getStore() != null ? customer.getStore().getId() : null;
            if (storeId != null && customerDao.existsCustomerByEmailByStoreExcludingId(updateRequest.email(), storeId, customerId)) {
                throw new DuplicateResourceException("Já existe um usuário cadastrado com esse email.");
            }
            customer.setEmail(updateRequest.email().trim().toLowerCase());
            changes = true;
        }

        if (updateRequest.age() != null && !updateRequest.age().equals(customer.getAge())) {
            customer.setAge(updateRequest.age());
            changes = true;
        }

        if (updateRequest.cpf() != null && !updateRequest.cpf().equals(customer.getCpf())) {
            customer.setCpf(updateRequest.cpf());
            changes = true;
        }

        if (updateRequest.phone() != null && !updateRequest.phone().equals(customer.getPhone())) {
            customer.setPhone(updateRequest.phone());
            changes = true;
        }

        Address address = customer.getAddresses().stream().findFirst().orElseGet(() -> {
            Address newAddress = new Address("", "", 0L, "", "", "");
            customer.addAddress(newAddress);
            return newAddress;
        });

        if (updateRequest.state() != null && !updateRequest.state().equalsIgnoreCase(address.getState())) {
            address.setState(updateRequest.state().trim().toUpperCase());
            changes = true;
        }

        if (updateRequest.zip() != null && !updateRequest.zip().equals(address.getZip())) {
            address.setZip(updateRequest.zip());
            changes = true;
        }

        if (updateRequest.street() != null && !updateRequest.street().equals(address.getStreet())) {
            address.setStreet(updateRequest.street());
            changes = true;
        }

        if (updateRequest.number() != null && !updateRequest.number().equals(address.getNumber())) {
            address.setNumber(updateRequest.number());
            changes = true;
        }

        if (updateRequest.district() != null && !updateRequest.district().equals(address.getDistrict())) {
            address.setDistrict(updateRequest.district());
            changes = true;
        }

        if (updateRequest.city() != null && !updateRequest.city().equals(address.getCity())) {
            address.setCity(updateRequest.city());
            changes = true;
        }

        if (updateRequest.reference() != null && !updateRequest.reference().equals(address.getReference())) {
            address.setReference(updateRequest.reference());
            changes = true;
        }

        if (!changes) {
           throw new RequestValidationException("Nenhum campo a ser atualizado.");
        }

        customerDao.updateCustomer(customer);
    }

    @Transactional
    public void uploadCustomerProfileImage(Integer customerId,
                                           MultipartFile file) {
        String previous = getCustomer(customerId).profileImageId();
        String profileImageId = UUID.randomUUID().toString();
        try {
            imageStore.putObject(
                    s3Buckets.getCustomer(),
                    "profile-images/%s/%s.jpg".formatted(customerId, profileImageId),
                    file.getBytes()
            );
        } catch (IOException e) {
            throw new RuntimeException("failed to upload profile image", e);
        }
        customerDao.updateCustomerProfileImageId(profileImageId, customerId);
        if (StringUtils.isNotBlank(previous)) {
            imageStore.deleteObject(s3Buckets.getCustomer(),
                    "profile-images/%s/%s.jpg".formatted(customerId, previous));
        }
    }

    public void importGoogleProfileImage(Integer customerId, String imageUrl) {
        URI uri;
        try {
            uri = URI.create(imageUrl);
        } catch (IllegalArgumentException exception) {
            return;
        }

        String host = uri.getHost();
        if (!"googleusercontent.com".equals(host)
                && (host == null || !host.endsWith(".googleusercontent.com"))) {
            return;
        }

        byte[] image;
        try {
            image = new RestTemplate().getForObject(uri, byte[].class);
        } catch (RestClientException exception) {
            return;
        }
        if (image == null || image.length == 0 || image.length > 5 * 1024 * 1024) {
            return;
        }

        String profileImageId = UUID.randomUUID().toString();
        imageStore.putObject(
                s3Buckets.getCustomer(),
                "profile-images/%s/%s.jpg".formatted(customerId, profileImageId),
                image);
        customerDao.updateCustomerProfileImageId(profileImageId, customerId);
    }

    public byte[] getCustomerProfileImage(Integer customerId, Long storeId) {
        CustomerDTO customer = getCustomerByIdAndStore(customerId, storeId);
        if (StringUtils.isBlank(customer.profileImageId())) {
            throw new ResourceNotFoundException(
                    "customer with id [%s] profile image not found".formatted(customerId));
        }

        byte[] profileImage = imageStore.getObject(
                s3Buckets.getCustomer(),
                "profile-images/%s/%s.jpg".formatted(customerId, customer.profileImageId())
        );
        return profileImage;
    }
}
