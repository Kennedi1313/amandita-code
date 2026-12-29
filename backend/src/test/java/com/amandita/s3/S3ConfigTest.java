package com.amandita.s3;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class S3ConfigTest {
    private final S3Config config = new S3Config();

    @Test
    void awsUsesRegionalEndpointByDefault() {
        try (var client = config.s3Client("us-east-1", false, "")) {
            var url = client.utilities().getUrl(r -> r.bucket("stage-images").key("photo.jpg"));
            assertTrue(url.getHost().endsWith(".amazonaws.com"));
        }
    }

    @Test
    void r2UsesAccountEndpointAndBucketPath() {
        String origin = "https://example.r2.cloudflarestorage.com";
        try (var client = config.s3Client("auto", false, origin)) {
            var url = client.utilities().getUrl(r -> r.bucket("stage-images").key("photo.jpg"));
            assertEquals(origin + "/stage-images/photo.jpg", url.toString());
        }
    }

    @Test
    void rejectsInsecureOrMalformedEndpoints() {
        for (String invalid : new String[]{"http://example.com", "https://example.com/bucket",
                "https://user@example.com", "https://example.com?token=x"}) {
            assertThrows(IllegalArgumentException.class, () -> config.s3Client("auto", false, invalid));
        }
    }
}
