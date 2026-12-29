package com.amandita.s3;

public interface ImageStore {
    void putObject(String bucket, String key, byte[] file);
    byte[] getObject(String bucket, String key);
    void deleteObject(String bucket, String key);
}
