package com.amandita.product;

import com.amandita.Sale.SaleDao;
import com.amandita.customer.CustomerDao;
import com.amandita.exception.RequestValidationException;
import com.amandita.exception.ResourceNotFoundException;
import com.amandita.s3.S3Buckets;
import com.amandita.s3.S3Service;
import com.amandita.store.Store;
import com.amandita.store.StoreDao;
import com.amandita.store.StorePlan;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ProductServiceTest {
    private final ProductDao productDao = mock(ProductDao.class);
    private final StoreDao storeDao = mock(StoreDao.class);
    private final S3Service s3Service = mock(S3Service.class);
    private final S3Buckets s3Buckets = mock(S3Buckets.class);
    private final ProductService productService = new ProductService(
            productDao,
            mock(SaleDao.class),
            mock(CustomerDao.class),
            storeDao,
            new ProductDTOMapper(),
            s3Service,
            s3Buckets
    );

    @BeforeEach
    void setUp() {
        when(s3Buckets.getProduct()).thenReturn("products");
    }

    @Test
    void removingSoldVariationsHidesThemWithoutDeletingSaleHistory() {
        Product product = new Product();
        ProductVariation sold = new ProductVariation();
        sold.setId(1);
        sold.setQuantity(4);
        sold.setPrice(1000);
        sold.setOptions(java.util.Map.of("Cor", "Azul"));
        ProductVariation unsold = new ProductVariation();
        unsold.setId(2);
        unsold.setQuantity(2);
        unsold.setPrice(1000);
        product.getVariations().add(sold);
        product.getVariations().add(unsold);
        when(productDao.existsSaleItemByVariationId(1)).thenReturn(true);

        org.springframework.test.util.ReflectionTestUtils.invokeMethod(
                productService, "syncProductVariations", product, List.of());

        assertThat(product.getVariations()).containsExactly(sold);
        assertThat(sold.isArchived()).isTrue();
        assertThat(sold.getQuantity()).isZero();
        assertThat(new ProductDTOMapper().apply(product).variations()).isEmpty();
    }

    @Test
    void imageOrderCombinesExistingAndUploadedPhotos() {
        when(productDao.selectProductByIdAndStore(12, 7L)).thenReturn(Optional.of(new Product()));
        when(productDao.selectAllImageIdsByProductId(12)).thenReturn(List.of("old", "new-a", "new-b"));

        assertThat(productService.resolveImageOrder(
                12, List.of("new:1", "id:old", "new:0"), 2, 7L))
                .containsExactly("new-b", "old", "new-a");
    }

    @Test
    void imageOrderRejectsDuplicatesAndForeignPhotos() {
        when(productDao.selectProductByIdAndStore(12, 7L)).thenReturn(Optional.of(new Product()));
        when(productDao.selectAllImageIdsByProductId(12)).thenReturn(List.of("a", "b"));

        assertThatThrownBy(() -> productService.resolveImageOrder(
                12, List.of("id:a", "id:a"), 0, 7L))
                .isInstanceOf(RequestValidationException.class);
        assertThatThrownBy(() -> productService.resolveImageOrder(
                12, List.of("id:a", "id:other"), 0, 7L))
                .isInstanceOf(RequestValidationException.class);
    }

    @Test
    void publicImageRequiresPublishedProductInStore() {
        assertThatThrownBy(() -> productService.getProductProfileImage(12, null, 7L, false))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(productDao).selectPublishedProductByIdAndStore(12, 7L);
        verifyNoInteractions(s3Service);
    }

    @Test
    void adminCanReadPausedProfileButNotUnlinkedImages() {
        Product product = new Product();
        product.setProfileImageId("cover");
        when(productDao.selectProductForImageByIdAndStore(12, 7L)).thenReturn(Optional.of(product));

        assertThatThrownBy(() -> productService.getProductProfileImage(12, "other", 7L, true))
                .isInstanceOf(ResourceNotFoundException.class);
        verifyNoInteractions(s3Service);

        productService.getProductProfileImage(12, null, 7L, true);
        verify(s3Service).getObject("products", "profile-images/12/cover.jpg");
    }

    @Test
    void unlinkedImagesCannotBeDeleted() {
        when(productDao.selectProductByIdAndStore(12, 7L)).thenReturn(Optional.of(new Product()));
        when(productDao.selectAllImageIdsByProductId(12)).thenReturn(List.of("cover"));
        assertThatThrownBy(() -> productService.updateProductImages(12, List.of(), List.of("other"), 7L))
                .isInstanceOf(RequestValidationException.class);
        verifyNoInteractions(s3Service);
    }

    @Test
    void deletingProductMarksItInactiveWithoutRemovingItsRecord() {
        Product product = new Product();
        product.setId(12);
        when(productDao.selectProductByIdAndStore(12, 7L)).thenReturn(Optional.of(product));

        productService.deleteProductById(12, 7L);

        assertThat(product.isActive()).isFalse();
        verify(productDao).updateProduct(product);
        verify(productDao, never()).selectAllImageIdsByProductId(12);
    }

    @Test
    void createsFreePlanProductsPausedWhenTenAreAlreadyPublished() {
        Store store = new Store();
        store.setId(7L);
        when(storeDao.findByIdForUpdate(7L)).thenReturn(Optional.of(store));
        when(productDao.countPublishedProductsByStore(7L)).thenReturn(10L);
        when(productDao.insertProduct(any(Product.class))).thenAnswer(invocation -> {
            Product inserted = invocation.getArgument(0);
            inserted.setId(24);
            return inserted;
        });

        Integer productId = productService.addProduct(
                new ProductRegistrationRequest(
                        "Produto novo", "Descrição", "0", "12,50", 5, "roupas", 0,
                        "untrusted-image-id", "simple", List.of()),
                7L);

        assertThat(productId).isEqualTo(24);
        var productCaptor = org.mockito.ArgumentCaptor.forClass(Product.class);
        verify(productDao).insertProduct(productCaptor.capture());
        assertThat(productCaptor.getValue().isPublished()).isFalse();
        assertThat(productCaptor.getValue().getProfileImageId()).isNull();
    }

    @Test
    void freePlanCannotPublishAnEleventhProduct() {
        Store store = new Store();
        store.setId(7L);
        Product product = new Product();
        product.setId(25);
        product.setPublished(false);
        when(storeDao.findByIdForUpdate(7L)).thenReturn(Optional.of(store));
        when(productDao.selectProductByIdAndStore(25, 7L)).thenReturn(Optional.of(product));
        when(productDao.countPublishedProductsByStore(7L)).thenReturn(10L);

        assertThatThrownBy(() -> productService.setProductPublished(25, true, 7L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("até 10 produtos publicados");

        assertThat(product.isPublished()).isFalse();
        verify(productDao, never()).updateProduct(product);
    }

    @Test
    void completePlanCanPublishProductsWithoutTheFreePlanLimit() {
        Store store = new Store();
        store.setId(7L);
        store.setPlan(StorePlan.COMPLETE);
        Product product = new Product();
        product.setId(26);
        product.setName("Produto");
        product.setDescription("Descrição");
        product.setPrice(1000);
        product.setQuantity(1);
        product.setCategory("roupas");
        product.setPublished(false);
        when(storeDao.findByIdForUpdate(7L)).thenReturn(Optional.of(store));
        when(productDao.selectProductByIdAndStore(26, 7L)).thenReturn(Optional.of(product));

        productService.setProductPublished(26, true, 7L);

        assertThat(product.isPublished()).isTrue();
        verify(productDao).updateProduct(product);
        verify(productDao, never()).countPublishedProductsByStore(7L);
    }

    @Test
    void legacySingleImageUploadUsesCompressedMultiImageStoragePath() throws Exception {
        Product product = new Product();
        product.setId(22);
        when(productDao.selectProductByIdAndStore(22, 7L)).thenReturn(Optional.of(product));
        List<String> storedImageIds = new ArrayList<>();
        when(productDao.selectAllImageIdsByProductId(22)).thenReturn(storedImageIds);
        doAnswer(invocation -> {
            storedImageIds.add(invocation.getArgument(0));
            return null;
        }).when(productDao).addProductImage(any(), eq(22));
        byte[] source = createImage(1600, 1000);
        MockMultipartFile file = new MockMultipartFile("file", "product.png", "image/png", source);

        productService.updateProductProfileImage(22, file, 7L);

        var keyCaptor = org.mockito.ArgumentCaptor.forClass(String.class);
        var bodyCaptor = org.mockito.ArgumentCaptor.forClass(byte[].class);
        verify(s3Service).putObject(eq("products"), keyCaptor.capture(), bodyCaptor.capture());
        assertThat(keyCaptor.getValue()).startsWith("profile-images/22/");
        byte[] uploaded = bodyCaptor.getValue();
        BufferedImage compressed = ImageIO.read(new ByteArrayInputStream(uploaded));
        assertThat(compressed.getWidth()).isLessThanOrEqualTo(800);
        assertThat(compressed.getHeight()).isLessThanOrEqualTo(800);
        verify(productDao).addProductImage(any(), eq(22));
    }

    @Test
    void rejectsMoreThanFiveImagesBeforeUploadingOrDeletingAnything() {
        Product product = new Product();
        product.setId(23);
        when(productDao.selectProductByIdAndStore(23, 7L)).thenReturn(Optional.of(product));
        when(productDao.selectAllImageIdsByProductId(23)).thenReturn(List.of("existing"));

        assertThatThrownBy(() -> productService.updateProductImages(
                23,
                List.of(new MockMultipartFile("files", "1.png", "image/png", new byte[]{1}),
                        new MockMultipartFile("files", "2.png", "image/png", new byte[]{1}),
                        new MockMultipartFile("files", "3.png", "image/png", new byte[]{1}),
                        new MockMultipartFile("files", "4.png", "image/png", new byte[]{1}),
                        new MockMultipartFile("files", "5.png", "image/png", new byte[]{1})),
                List.of(),
                7L))
                .isInstanceOf(RequestValidationException.class)
                .hasMessageContaining("no máximo 5");

        verify(s3Service, never()).putObject(any(), any(), any());
        verify(s3Service, never()).deleteObject(any(), any());
    }

    private byte[] createImage(int width, int height) throws IOException {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        ImageIO.write(image, "png", output);
        return output.toByteArray();
    }
}
