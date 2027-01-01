import { FiMoreHorizontal } from "react-icons/fi";
import ProductImage from "./ProductImage";
import {
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Portal,
  IconButton,
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  Box,
  Button,
  Flex,
  HStack,
  Stack,
  Tag,
  Text,
  useDisclosure,
} from "@chakra-ui/react";
import { useRef, useState } from "react";
import {
  deleteProduct,
  productsPictureUrl,
  setProductPublished,
} from "../../services/product-client.js";
import {
  errorNotification,
  successNotification,
} from "../../services/notification.js";
import UpdateProductDrawer from "./UpdateProductDrawer.jsx";
import { FiEdit, FiPackage, FiPause, FiPlay, FiTrash2 } from "react-icons/fi";

export default function CardWithImage({
  id,
  profileImageId,
  name,
  originalPrice,
  price,
  category,
  quantity,
  description,
  promo,
  variations,
  weightKg,
  widthCm,
  heightCm,
  lengthCm,
  fetchProducts,
  published = true,
  shippingMeasuresRequired = false,
}) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const cancelRef = useRef();
  const [isPublicationUpdating, setPublicationUpdating] = useState(false);

  const togglePublication = async () => {
    setPublicationUpdating(true);
    try {
      await setProductPublished(id, !published);
      successNotification(
        published ? "Produto pausado" : "Produto publicado",
        published
          ? "O produto continua salvo no painel e não aparece na loja."
          : "O produto voltou a aparecer na loja.",
      );
      await fetchProducts();
    } catch (err) {
      const limitReached = !published && err.response?.status === 409;
      errorNotification(
        limitReached
          ? "Limite de produtos publicados"
          : "Publicação não confirmada",
        limitReached
          ? "O plano Grátis permite 10 produtos na vitrine. Pause um deles ou escolha o plano Completo."
          : "Confira a lista de produtos antes de tentar novamente.",
      );
    } finally {
      setPublicationUpdating(false);
    }
  };

  return (
    <Box
      w="full"
      display="flex"
      flexDirection="column"
      bg="white"
      border="1px solid"
      borderColor="gray.100"
      borderRadius="lg"
      overflow="hidden"
      boxShadow="sm"
      transition="all 0.18s ease"
      _hover={{ boxShadow: "md", borderColor: "#d8c9ff" }}
    >
      <ImageSection
        id={id}
        profileImageId={profileImageId}
        category={category}
        quantity={quantity}
        promo={promo}
        variations={variations}
        published={published}
      />

      <Flex direction="column" gap={2} p={3} flex={1}>
        <ProductDetails
          name={name}
          price={price}
          variations={variations}
          quantity={quantity}
        />

        {shippingMeasuresRequired && published &&
          [weightKg, widthCm, heightCm, lengthCm].some((value) => !(Number(value) > 0)) && (
            <Text fontSize="xs" fontWeight="medium" color="orange.700">
              Falta peso ou medida para envio
            </Text>
          )}

        <Box mt="auto">
          <ActionButtons
            id={id}
            name={name}
            originalPrice={originalPrice}
            price={price}
            category={category}
            quantity={quantity}
            promo={promo}
            description={description}
            weightKg={weightKg}
            widthCm={widthCm}
            heightCm={heightCm}
            lengthCm={lengthCm}
            onOpen={onOpen}
            variations={variations}
            fetchProducts={fetchProducts}
            isOpen={isOpen}
            onClose={onClose}
            cancelRef={cancelRef}
            published={published}
            isPublicationUpdating={isPublicationUpdating}
            onTogglePublication={togglePublication}
          />
        </Box>
      </Flex>
    </Box>
  );
}

const ImageSection = ({
  id,
  profileImageId,
  category,
  quantity,
  promo,
  variations,
  published,
}) => {
  const totalQuantity =
    variations && variations.length > 0
      ? variations.reduce(
          (acc, variation) => acc + Number(variation.quantity || 0),
          0,
        )
      : Number(quantity || 0);

  return (
    <Box position="relative" bg="gray.50">
      <ProductImage
        w="full"
        aspectRatio={1}
        maxH="210px"
        objectFit="cover"
        src={
          profileImageId ? productsPictureUrl(id, profileImageId) : undefined
        }
        alt="Capa do produto"
      />

      <Tag
        position="absolute"
        top={2}
        left={2}
        bg="white"
        color="#1f633c"
        border="1px solid"
        borderColor="#e4f2d5"
        fontWeight="semibold"
        px={2}
        py={1}
        borderRadius="full"
        maxW="calc(100% - 72px)"
        noOfLines={1}
      >
        {category}
      </Tag>

      <Tag
        colorScheme={published ? "brand" : "orange"}
        position="absolute"
        top={10}
        left={2}
        border="1px solid"
        fontWeight="semibold"
        px={2}
        py={1}
        borderRadius="full"
        maxW="calc(100% - 72px)"
        noOfLines={1}
      >
        {published ? "Publicado na loja" : "Pausado"}
      </Tag>

      <Tag
        position="absolute"
        top={2}
        right={2}
        bg={totalQuantity > 0 ? "green.500" : "red.500"}
        color="white"
        fontWeight="bold"
        borderRadius="full"
        px={2.5}
        py={1}
      >
        <HStack spacing={1}>
          <FiPackage />
          <Text as="span">{totalQuantity}</Text>
        </HStack>
      </Tag>

      <HStack position="absolute" bottom={2} left={2} right={2} spacing={2}>
        {promo > 0 && (
          <Tag bg="red.500" color="white" fontWeight="bold" borderRadius="full">
            {promo}% OFF
          </Tag>
        )}

        {variations?.length > 0 && (
          <Tag
            bg="brand.600"
            color="white"
            fontWeight="semibold"
            borderRadius="full"
          >
            {variations.length} variações
          </Tag>
        )}
      </HStack>
    </Box>
  );
};

const ProductDetails = ({ name, price, variations, quantity }) => {
  const hasVariations = variations && variations.length > 0;
  const totalQuantity = hasVariations
    ? variations.reduce(
        (acc, variation) => acc + Number(variation.quantity || 0),
        0,
      )
    : Number(quantity || 0);

  const variationPriceText = hasVariations
    ? (() => {
        const prices = variations
          .map((variation) =>
            parseFloat(
              String(variation.price || "")
                .replace(".", "")
                .replace(",", "."),
            ),
          )
          .filter((variationPrice) => variationPrice > 0);
        if (prices.length === 0) return "R$ 0,00";

        const min = Math.min(...prices);
        const max = Math.max(...prices);
        const format = (value) => value.toFixed(2).replace(".", ",");

        return `R$ ${format(min)} ~ R$ ${format(max)}`;
      })()
    : null;

  return (
    <Stack spacing={2}>
      <Text
        fontSize="md"
        lineHeight="shorter"
        h="40px"
        noOfLines={2}
        fontWeight="semibold"
        color="gray.900"
        overflowWrap="anywhere"
        wordBreak="break-word"
        title={name}
      >
        {name}
      </Text>

      <Flex
        align={{ base: "flex-start", sm: "center" }}
        justify="space-between"
        gap={3}
        minH="34px"
      >
        <Text
          fontSize={{ base: "md", md: "md" }}
          fontWeight="bold"
          color="gray.900"
          lineHeight="short"
          whiteSpace="nowrap"
          noOfLines={1}
        >
          {hasVariations ? variationPriceText : `R$ ${price}`}
        </Text>
      </Flex>
    </Stack>
  );
};

const ActionButtons = ({
  id,
  name,
  originalPrice,
  price,
  category,
  quantity,
  promo,
  description,
  weightKg,
  widthCm,
  heightCm,
  lengthCm,
  onOpen,
  variations,
  fetchProducts,
  isOpen,
  onClose,
  cancelRef,
  published,
  isPublicationUpdating,
  onTogglePublication,
}) => (
  <>
    <Flex gap={2} align="center">
      <UpdateProductDrawer
        buttonProps={{
          size: "md",
          colorScheme: "brand",
          leftIcon: <FiEdit />,
        }}
        initialValues={{
          id,
          name,
          description,
          originalPrice,
          price,
          quantity,
          category,
          weightKg,
          widthCm,
          heightCm,
          lengthCm,
          promo,
          variations,
        }}
        productId={id}
        fetchProducts={fetchProducts}
      />
      <Menu>
        <MenuButton
          as={IconButton}
          aria-label={"Opções de " + name}
          icon={<FiMoreHorizontal />}
          variant="outline"
          isLoading={isPublicationUpdating}
        />
        <Portal>
          <MenuList>
            <MenuItem
              icon={published ? <FiPause /> : <FiPlay />}
              onClick={onTogglePublication}
            >
              {published ? "Pausar vendas" : "Publicar"}
            </MenuItem>
            <MenuItem icon={<FiTrash2 />} color="red.600" onClick={onOpen}>
              Excluir produto
            </MenuItem>
          </MenuList>
        </Portal>
      </Menu>
    </Flex>
    <DeleteAlertDialog
      isOpen={isOpen}
      onClose={onClose}
      cancelRef={cancelRef}
      name={name}
      id={id}
      fetchProducts={fetchProducts}
    />
  </>
);

const DeleteAlertDialog = ({
  isOpen,
  onClose,
  cancelRef,
  name,
  id,
  fetchProducts,
}) => (
  <AlertDialog
    isOpen={isOpen}
    leastDestructiveRef={cancelRef}
    onClose={onClose}
  >
    <AlertDialogOverlay>
      <AlertDialogContent>
        <AlertDialogHeader fontSize="lg" fontWeight="bold">
          Excluir Produto
        </AlertDialogHeader>
        <AlertDialogBody>
          Tem certeza que deseja excluir {name}? Ele deixará de aparecer na loja
          e na lista de produtos. Os pedidos anteriores serão mantidos.
        </AlertDialogBody>
        <AlertDialogFooter>
          <Button ref={cancelRef} onClick={onClose}>
            Cancelar
          </Button>
          <Button
            colorScheme="red"
            onClick={async () => {
              try {
                await deleteProduct(id);
                successNotification(
                  "Produto excluído",
                  `${name} foi removido da loja.`,
                );
                try {
                  await fetchProducts();
                } catch (err) {
                  console.error(err);
                }
              } catch (err) {
                errorNotification(
                  err.code || "Erro",
                  err.response?.data?.message || "Falha ao deletar o produto",
                );
              } finally {
                onClose();
              }
            }}
            ml={3}
          >
            Excluir
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialogOverlay>
  </AlertDialog>
);
