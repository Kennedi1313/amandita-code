import assert from "node:assert/strict";
import test from "node:test";
import {
  photoErrorMessage,
  preparePhoto,
  validatePhotoBatch,
} from "../src/services/photos.js";

const MB = 1024 * 1024;

test("explains oversized uploads and storage failures without exposing storage details", () => {
  const error = (status) => ({
    response: { status, data: { message: "Internal storage details" } },
  });
  assert.match(photoErrorMessage(error(413)), /menores/);
  assert.match(photoErrorMessage(error(507)), /suporte/);
  assert.equal(
    photoErrorMessage(error(500), "Tente novamente"),
    "Tente novamente",
  );
  assert.match(photoErrorMessage({ code: "ERR_NETWORK" }), /antes de tentar/);
});

test("reserves multipart overhead and checks the five-photo limit", () => {
  assert.doesNotThrow(() =>
    validatePhotoBatch(Array(5).fill({ size: 2 * MB })),
  );
  assert.throws(
    () => validatePhotoBatch(Array(6).fill({ size: 100 })),
    /5 fotos/,
  );
  assert.throws(
    () => validatePhotoBatch(Array(4).fill({ size: 3 * MB })),
    /menores/,
  );
});

test("rejects empty or unsupported photos before decoding", async () => {
  await assert.rejects(preparePhoto({ size: 0, type: "image/jpeg" }), /JPG/);
  await assert.rejects(
    preparePhoto({ size: 32, type: "image/svg+xml" }),
    /PNG/,
  );
});

test("scales camera photos and keeps brand transparency", async (t) => {
  const canvas = {
    getContext: () => ({ fillRect() {}, drawImage() {} }),
    toBlob: (callback, type) => callback(new Blob(["converted"], { type })),
  };
  globalThis.Image = class {
    naturalWidth = 4000;
    naturalHeight = 3000;
    async decode() {}
  };
  globalThis.document = { createElement: () => canvas };
  t.after(() => {
    delete globalThis.Image;
    delete globalThis.document;
  });
  const source = new File(["original"], "photo.webp", { type: "image/webp" });
  const product = await preparePhoto(source);
  assert.equal(product.type, "image/jpeg");
  assert.deepEqual([canvas.width, canvas.height], [1200, 900]);
  const logo = await preparePhoto(source, { brand: true });
  assert.equal(logo.type, "image/png");
  assert.deepEqual([canvas.width, canvas.height], [1600, 1200]);
  assert.equal(await source.text(), "original");
});
