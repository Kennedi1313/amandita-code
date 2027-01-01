import ProductDrawer from "./ProductDrawer.jsx";
import { Button, useDisclosure } from "@chakra-ui/react";
import UpdateProductForm from "./UpdateProductForm.jsx";
import { FiEdit } from "react-icons/fi";

const UpdateProductDrawer = ({
  fetchProducts,
  initialValues,
  productId,
  buttonProps = {},
}) => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  return (
    <>
      <Button
        colorScheme="brand"
        width={"full"}
        rounded={"md"}
        leftIcon={<FiEdit />}
        _hover={{
          transform: "translateY(-2px)",
          boxShadow: "lg",
        }}
        onClick={onOpen}
        {...buttonProps}
      >
        Editar
      </Button>
      <ProductDrawer
        title="Atualizar Produto"
        isOpen={isOpen}
        onClose={onClose}
      >
        <UpdateProductForm
          fetchProducts={fetchProducts}
          initialValues={initialValues}
          productId={productId}
        />
      </ProductDrawer>
    </>
  );
};

export default UpdateProductDrawer;
