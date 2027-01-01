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
  onOrderChange,
}) => {
  const [imageLimitMessage, setImageLimitMessage] = useState("");
  const remainingSlots = Math.max(
    0,
    MAX_PRODUCT_PHOTOS - existingImages.length - newImages.length,
  );
  const previews = useRef(new Set());
  const draggedPhoto = useRef(null);
  const pointer = useRef(null);
  const [drag, setDrag] = useState(null);
  const hasReordered = useRef(false);
  const [photoOrder, setPhotoOrder] = useState([]);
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

  const { getRootProps, getInputProps, isDragActive, rootRef } = useDropzone({
    noClick: true,
    noKeyboard: true,
    accept: Object.fromEntries(
      PHOTO_TYPES.split(",").map((type) => [type, []]),
    ),
    maxFiles: Math.max(remainingSlots, 1),
    disabled: busy || remainingSlots === 0,
    onDrop,
  });

  useEffect(() => {
    function pastePhotos(event) {
      const photos = Array.from(event.clipboardData?.files || []).filter(
        (file) => file.type.startsWith("image/"),
      );
      if (!photos.length || busy || !remainingSlots) return;
      event.preventDefault();
      void onDrop(photos, []);
    }
    const drawer = rootRef.current?.closest('[role="dialog"]');
    drawer?.addEventListener("paste", pastePhotos);
    return () => drawer?.removeEventListener("paste", pastePhotos);
  }, [busy, remainingSlots, onDrop]);

  const photos = [
    ...existingImages.map((image) => ({
      key: `id:${image.id}`,
      type: "existing",
      data: image,
    })),
    ...newImages.map((file) => ({
      key: `file:${file.preview}`,
      type: "new",
      data: file,
    })),
  ];
  const photoMap = new Map(photos.map((photo) => [photo.key, photo]));
  const orderedPhotos = [
    ...photoOrder.filter((key) => photoMap.has(key)).map((key) => photoMap.get(key)),
    ...photos.filter((photo) => !photoOrder.includes(photo.key)),
  ];

  const serializedOrder = orderedPhotos.map((photo) =>
    photo.type === "existing"
      ? `id:${photo.data.id}`
      : `new:${newImages.indexOf(photo.data)}`,
  ).join("|");

  useEffect(() => {
    if (hasReordered.current) {
      onOrderChange?.(serializedOrder ? serializedOrder.split("|") : []);
    }
  }, [serializedOrder, onOrderChange]);

  function photoAt(slots, event) {
    return slots.find(({ rect }) =>
      event.clientX >= rect.left - 4 && event.clientX <= rect.right + 4 &&
      event.clientY >= rect.top - 4 && event.clientY <= rect.bottom + 4
    )?.key;
  }

  function endDrag() {
    pointer.current = null;
    draggedPhoto.current = null;
    setDrag(null);
  }

  const movePhoto = (targetKey) => {
    const sourceKey = draggedPhoto.current;
    if (!sourceKey || sourceKey === targetKey) return;
    const keys = orderedPhotos.map((photo) => photo.key);
    const from = keys.indexOf(sourceKey);
    const to = keys.indexOf(targetKey);
    if (from < 0 || to < 0) return;
    keys.splice(to, 0, ...keys.splice(from, 1));
    setPhotoOrder(keys);
    // Upload order must match the indices sent to the API.
    const files = keys.map((key) => photoMap.get(key))
      .filter((photo) => photo.type === "new")
      .map((photo) => photo.data);
    setNewImages(files);
    hasReordered.current = true;

  };

  return (
    <>
      <Box w="100%" p={0} mb={4}>
        <Flex flexWrap="wrap" justify="center" gap={2}>
          {orderedPhotos.map((item, index) => {
            const isExisting = item.type === "existing";
            return (
              <Box
                key={item.key}
                data-photo-key={item.key}
                tabIndex={busy ? -1 : 0}
                role="group"
                aria-label={`Foto ${index + 1}${index === 0 ? ", capa" : ""}`}
                draggable={false}
                userSelect="none"
                onDragStart={(event) => event.preventDefault()}
                onPointerDown={(event) => {
                  if (busy || !event.isPrimary || event.button !== 0 ||
                      event.target.closest("button")) return;
                  const tile = event.currentTarget;
                  const slots = Array.from(
                    tile.parentElement.querySelectorAll("[data-photo-key]"),
                    (node) => ({
                      key: node.dataset.photoKey,
                      rect: node.getBoundingClientRect(),
                    }),
                  );
                  pointer.current = { slots, x: event.clientX, y: event.clientY };
                  draggedPhoto.current = item.key;
                  tile.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  const start = pointer.current;
                  if (!start || draggedPhoto.current !== item.key) return;
                  const dx = event.clientX - start.x;
                  const dy = event.clientY - start.y;
                  if (!drag && Math.hypot(dx, dy) < 4) return;
                  const target = photoAt(start.slots, event);
                  setDrag({ key: item.key, target, dx, dy });
                }}
                onPointerUp={(event) => {
                  if (!pointer.current || draggedPhoto.current !== item.key) return;
                  const target = photoAt(pointer.current.slots, event);
                  if (target && !busy) movePhoto(target);
                  endDrag();
                }}
                onLostPointerCapture={endDrag}
                onPointerCancel={endDrag}
                transform={drag?.key === item.key
                  ? `translate(${drag.dx}px, ${drag.dy}px) scale(1.04)`
                  : undefined}
                zIndex={drag?.key === item.key ? 2 : 0}
                boxShadow={drag?.key === item.key ? "lg" : undefined}
                outline={drag?.target === item.key && drag.key !== item.key
                  ? "3px solid var(--chakra-colors-brand-500)" : undefined}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget || busy) return;
                  const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
                  const target = orderedPhotos[index + direction];
                  if (!direction || !target) return;
                  event.preventDefault();
                  draggedPhoto.current = item.key;
                  movePhoto(target.key);
                  draggedPhoto.current = null;
                }}
                position="relative"
                boxSize="100px"
                touchAction="none"
                cursor={busy ? "default" : drag ? "grabbing" : "grab"}
                border="2px solid"
                borderColor={index === 0 ? "brand.500" : "gray.200"}
                rounded="md"
                overflow="hidden"
              >
                <Box pointerEvents="none" boxSize="100%">
                  <ProductImage
                    src={isExisting ? item.data.url : item.data.preview}
                    objectFit="cover"
                    boxSize="100%"
                  />
                </Box>
                {index === 0 && (
                  <Text
                    position="absolute"
                    bottom={0}
                    width="full"
                    bg="blackAlpha.700"
                    color="white"
                    fontSize="xs"
                    textAlign="center"
                    pointerEvents="none"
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
                  onClick={() => {
                    if (isExisting) removeExistingImage(item.data);
                    else removeNewImage(item.data);
                    // Recalculate the remaining order on the next render.
                  }}
                />
              </Box>
            );
          })}
        </Flex>
      </Box>

      <Box
        {...getRootProps()}
        position="relative"
        _focusWithin={{ outline: "2px solid", outlineColor: "brand.500" }}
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
        <input
          {...getInputProps({ "aria-label": "Escolher fotos", tabIndex: 0 })}
          disabled={busy || remainingSlots === 0}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            opacity: 0,
            cursor: busy || !remainingSlots ? "not-allowed" : "pointer",
          }}
        />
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
        Arraste as fotos para reordenar. A primeira é a capa.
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
