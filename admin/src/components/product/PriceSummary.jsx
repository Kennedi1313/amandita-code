import { Text } from "@chakra-ui/react";

export default function PriceSummary({ price, promo }) {
  const cents = Number(String(price || "").replace(/\D/g, ""));
  const discount = Number(promo || 0);
  if (!cents || discount <= 0 || discount > 100) return null;
  return (
    <Text color="brand.700" fontSize="sm" fontWeight="semibold" role="status">
      Preço com desconto{" "}
      {((cents * (1 - discount / 100)) / 100).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      })}
    </Text>
  );
}
