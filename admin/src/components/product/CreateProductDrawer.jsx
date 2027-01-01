import ProductDrawer from "./ProductDrawer.jsx";
import { Button, useDisclosure } from "@chakra-ui/react";
import CreateProductForm from "../shared/CreateProductForm.jsx";
import { FiPlusCircle } from "react-icons/fi";

const AddIcon = () => "+";
const CloseIcon = () => "x";

const CreateProductDrawer = ({ fetchProducts }) => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  return (
    <>
      <Button colorScheme="brand" leftIcon={<FiPlusCircle />} onClick={onOpen}>
        Novo produto
      </Button>
      <ProductDrawer title="Novo produto" isOpen={isOpen} onClose={onClose}>
        <CreateProductForm fetchProducts={fetchProducts} />
      </ProductDrawer>
    </>
  );
};

export default CreateProductDrawer;
