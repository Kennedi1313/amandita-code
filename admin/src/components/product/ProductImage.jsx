import { Center, Image } from "@chakra-ui/react";
import { FiShoppingBag } from "react-icons/fi";
import useApiImage from "../../hooks/useApiImage";

export default function ProductImage({ src, alt, fallback, ...props }) {
  const objectUrl = useApiImage(src);
  const placeholder = fallback || (
    <Center
      {...props}
      bg="gray.100"
      color="gray.500"
      role="img"
      aria-label="Foto indisponível"
    >
      <FiShoppingBag size={24} />
    </Center>
  );

  return (
    <Image
      {...props}
      src={objectUrl}
      alt={alt || "Foto do produto"}
      fallback={placeholder}
    />
  );
}
