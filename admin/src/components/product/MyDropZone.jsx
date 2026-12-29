import ProductImage from "./ProductImage";
import { useEffect, useRef, useState } from "react";
import {
  MAX_PRODUCT_PHOTOS,
  PHOTO_TYPES,
  photoErrorMessage,
  preparePhoto,
  validatePhotoBatch,
} from "../../services/photos.js";
import { Box, Flex, Stack, IconButton, Text } from "@chakra-ui/react";
import { useDropzone } from "react-dropzone";
import { FiUpload, FiX } from "react-icons/fi";

const MyDropzone = ({
  existingImages = [], // imagens do backend [{id, url}]
  setExistingImages, // setter para imagens antigas
  newImages = [], // arquivos novos
  setNewImages, // setter para arquivos novos
  setImagesToDelete, // ids de imagens antigas a remover
  disabled,
  preparing,
  setPreparing,
}) => {
  const [imageLimitMessage, setImageLimitMessage] = useState("");
  const remainingSlots = Math.max(
    0,
    MAX_PRODUCT_PHOTOS - existingImages.length - newImages.length,
  );
  const previews = useRef(new Set());
  const mounted = useRef(false);
  const busy = disabled || preparing;

  useEffect(() => {
    mounted.current = true;
    const urls = previews.current;
    return () => {
      mounted.current = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    const active = new Set(newImages.map((file) => file.preview));
    for (const url of previews.current) {
      if (!active.has(url)) {
        URL.revokeObjectURL(url);
        previews.current.delete(url);
      }
    }
  }, [newImages]);

  const removeExistingImage = (imageToRemove) => {
    setImageLimitMessage("");
    setExistingImages((prev) =>
      prev.filter((img) => img.id !== imageToRemove.id),
    );
    setImagesToDelete((prev) => [...prev, imageToRemove.id]);
  };

  const removeNewImage = (fileToRemove) => {
    setImageLimitMessage("");
    setNewImages((prev) => prev.filter((file) => file !== fileToRemove));
  };

  const onDrop = async (files, rejected) => {
    if (busy) return;
    if (files.length + rejected.length > remainingSlots) {
      setImageLimitMessage(
        remainingSlots === 1
          ? "Escolha só mais uma foto ou remova uma das anteriores."
          : `Escolha até mais ${remainingSlots} fotos ou remova uma das anteriores.`,
      );
      return;
    }
    if (rejected.length) {
      setImageLimitMessage("Escolha fotos em JPG ou PNG e tente novamente.");
      return;
    }
    setPreparing(true);
    setImageLimitMessage("");
    try {
      const prepared = [];
      // Decode one at a time to avoid holding several camera photos in memory.
      for (const file of files) {
        prepared.push(await preparePhoto(file));
        if (!mounted.current) return;
      }
      validatePhotoBatch([...newImages, ...prepared]);
      for (const file of prepared) {
        file.preview = URL.createObjectURL(file);
        previews.current.add(file.preview);
      }
      setNewImages((prev) => [...prev, ...prepared]);
    } catch (error) {
      setImageLimitMessage(photoErrorMessage(error, "Escolha outra foto."));
    } finally {
      if (mounted.current) setPreparing(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: Object.fromEntries(
      PHOTO_TYPES.split(",").map((type) => [type, []]),
    ),
    maxFiles: Math.max(remainingSlots, 1),
    disabled: busy || remainingSlots === 0,
    onDrop,
  });

  return (
    <>
      <Box w="100%" textAlign="center" p={0} rounded="md" mb={4}>
        <Flex flexWrap="wrap" gap={2} justifyContent="center">
          {[
            ...existingImages.map((img) => ({ type: "existing", data: img })),
            ...newImages.map((file) => ({ type: "new", data: file })),
          ].map((item, index, arr) => {
            const isLast = index === arr.length - 1;
            const isExisting = item.type === "existing";
            const key = isExisting
              ? item.data.id
              : item.data.name + item.data.preview;
            const borderColor = isLast ? "#1f633c" : "#eee";

            return (
              <Box
                key={key}
                position="relative"
                boxSize="100px"
                border="3px solid"
                borderColor={borderColor}
                rounded="md"
                overflow="hidden"
              >
                <ProductImage
                  src={isExisting ? item.data.url : item.data.preview}
                  objectFit="cover"
                  boxSize="100%"
                />
                {isLast && (
                  <Text
                    position="absolute"
                    bottom={0}
                    width="full"
                    bg="blackAlpha.700"
                    color="white"
                    fontSize="xs"
                  >
                    Capa
                  </Text>
                )}
                <IconButton
                  icon={<FiX />}
                  size="xs"
                  colorScheme="red"
                  position="absolute"
                  top="1"
                  right="1"
                  type="button"
                  isDisabled={busy}
                  aria-label={`Remover foto ${index + 1}`}
                  onClick={() =>
                    isExisting
                      ? removeExistingImage(item.data)
                      : removeNewImage(item.data)
                  }
                />
              </Box>
            );
          })}
        </Flex>
      </Box>

      <Box
        {...getRootProps({ role: "button", "aria-label": "Escolher fotos" })}
        w="100%"
        textAlign="center"
        border="dashed"
        borderColor="#1f633c"
        borderRadius="3xl"
        fontWeight="bold"
        color={remainingSlots === 0 ? "gray.500" : "#1f633c"}
        p={6}
        rounded="md"
        cursor={remainingSlots === 0 ? "not-allowed" : "pointer"}
        opacity={remainingSlots === 0 ? 0.65 : 1}
      >
        <input {...getInputProps()} />
        {preparing ? (
          <p role="status">Preparando as fotos…</p>
        ) : isDragActive ? (
          <p>Solte as imagens aqui...</p>
        ) : (
          <Stack textAlign="center" alignContent="center">
            <FiUpload style={{ width: "100%", fontWeight: "bold" }} />
            <p>
              {remainingSlots === 0
                ? "5 de 5 fotos. Remova uma para trocar."
                : `Escolher fotos (${existingImages.length + newImages.length} de 5)`}
            </p>
          </Stack>
        )}
      </Box>
      <Text fontSize="sm" color="gray.600" textAlign="center">
        Prefira JPG ou PNG. A última foto será a capa. Reduzimos fotos grandes
        automaticamente, sem alterar os arquivos do seu celular.
      </Text>
      {imageLimitMessage && (
        <Text mt={2} color="orange.600" fontSize="sm" role="status">
          {imageLimitMessage}
        </Text>
      )}
    </>
  );
};

export default MyDropzone;
