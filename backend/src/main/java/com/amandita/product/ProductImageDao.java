package com.amandita.product;

import java.util.List;

public interface ProductImageDao {
    List<String> getImageIdsByProductId(Integer productId);
    void reorder(Integer productId, List<String> imageIds);
}
