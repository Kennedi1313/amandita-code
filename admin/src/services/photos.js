const MB = 1024 * 1024;
export const MAX_PRODUCT_PHOTOS = 5;
export const PHOTO_TYPES =
  "image/jpeg,image/png,image/webp,image/heic,image/heif";
const FORMAT_HELP =
  "Não conseguimos abrir essa foto. Salve uma cópia em JPG ou PNG e escolha novamente.";
const SIZE_HELP =
  "As fotos ficaram grandes demais para um único envio. Escolha imagens menores ou envie menos fotos por vez.";

class PhotoError extends Error {}

export function photoErrorMessage(error, fallback) {
  if (error instanceof PhotoError) return error.message;
  const status = error?.response?.status;
  if (status === 413) return SIZE_HELP;
  if (status === 507) {
    return "O espaço para fotos acabou. Fale com o suporte para liberar espaço e tente novamente.";
  }
  if (status === 415) return FORMAT_HELP;
  if (status === 401) return "Entre na sua conta novamente para continuar.";
  if (error?.code === "ERR_NETWORK" || error?.code === "ECONNABORTED") {
    return "A conexão falhou. Confira se a alteração apareceu na loja antes de tentar de novo.";
  }
  const message = error?.response?.data?.message;
  return status >= 400 && status < 500 && typeof message === "string" && message
    ? message
    : fallback;
}

// Leave space for the product JSON and multipart boundaries in the 12 MiB request.
export function validatePhotoBatch(files) {
  if (files.length > MAX_PRODUCT_PHOTOS) {
    throw new PhotoError("Escolha até 5 fotos por produto.");
  }
  if (files.reduce((sum, file) => sum + file.size, 0) > 12 * MB - 64 * 1024) {
    throw new PhotoError(SIZE_HELP);
  }
}

export async function preparePhoto(file, { brand = false } = {}) {
  if (!file?.size || !PHOTO_TYPES.split(",").includes(file.type)) {
    throw new PhotoError(FORMAT_HELP);
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    const maxSide = brand ? 1600 : 1200;
    const scale = Math.min(
      1,
      maxSide / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const nativeType =
      file.type === "image/jpeg" || (brand && file.type === "image/png");
    if (scale === 1 && nativeType && file.size <= 2 * MB) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    const type =
      brand && file.type !== "image/jpeg" ? "image/png" : "image/jpeg";
    if (type === "image/jpeg") {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, type, 0.9),
    );
    if (!blob) throw new PhotoError(FORMAT_HELP);
    if (blob.size > 5 * MB) {
      throw new PhotoError(
        "Escolha uma imagem menor ou salve em JPG para reduzir o tamanho.",
      );
    }
    const extension = type === "image/png" ? "png" : "jpg";
    return new File(
      [blob],
      file.name.replace(/\.[^.]+$/, "") + "." + extension,
      { type },
    );
  } catch (error) {
    if (error instanceof PhotoError) throw error;
    throw new PhotoError(FORMAT_HELP);
  } finally {
    URL.revokeObjectURL(url);
  }
}
