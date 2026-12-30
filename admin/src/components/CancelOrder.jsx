import { useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Flex,
  IconButton,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Portal,
  Text,
  useDisclosure,
} from "@chakra-ui/react";
import { FiMoreHorizontal } from "react-icons/fi";
import { cancelOrder } from "../services/product-client.js";
import { errorNotification } from "../services/notification.js";

export default function CancelOrder({ sale, amount, onChange, disabled }) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [restock, setRestock] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  if (!sale || sale.paymentMethod !== "MERCADO_PAGO") return null;
  const retry = sale.status === "CANCELANDO";
  const complete = sale.cancellationRefund === "REFUNDED";
  const checkLabel = complete && sale.cancellationLabel === "REQUESTED";
  if (
    !retry &&
    !checkLabel &&
    !["APROVADO", "PREPARANDO"].includes(sale.status)
  )
    return null;
  async function submit() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const { data } = await cancelOrder(
        sale.id,
        sale.cancellationRestock ?? restock,
      );
      onChange({
        ...sale,
        status: data.status,
        cancellationRestock: data.restock,
        cancellationRefund: data.refund,
        cancellationLabel: data.label,
      });
      onClose();
    } catch (e) {
      const message =
        e.response?.data?.message ||
        "Atualize o pedido para conferir o cancelamento.";
      if (isOpen) setError(message);
      else errorNotification("Não foi possível atualizar", message);
    } finally {
      setPending(false);
    }
  }
  if (retry || checkLabel)
    return (
      <Button size="sm" isLoading={pending} onClick={submit}>
        {checkLabel ? "Consultar etiqueta" : "Retomar cancelamento"}
      </Button>
    );
  return (
    <>
      <Menu>
        <MenuButton
          as={IconButton}
          aria-label="Mais opções do pedido"
          icon={<FiMoreHorizontal />}
          variant="ghost"
          isDisabled={disabled}
        />
        <Portal>
          <MenuList>
            <MenuItem
              color="red.700"
              onClick={() => {
                setError("");
                onOpen();
              }}
            >
              Cancelar pedido
            </MenuItem>
          </MenuList>
        </Portal>
      </Menu>
      <Modal
        isOpen={isOpen}
        isCentered
        onClose={pending ? () => {} : onClose}
        size="sm"
      >
        <ModalOverlay />
        <ModalContent mx={3}>
          <ModalHeader>Cancelar pedido #{sale.id}?</ModalHeader>
          <ModalBody>
            <Text>
              <strong>{amount}</strong> serão devolvidos pelo Mercado Pago.
            </Text>
            {sale.melhorEnvioShipmentId && (
              <Text mt={2}>A etiqueta será cancelada. Não poste o pacote.</Text>
            )}
            <Checkbox
              mt={4}
              isDisabled={pending}
              colorScheme="brand"
              isChecked={restock}
              onChange={(e) => setRestock(e.target.checked)}
            >
              Devolver produtos ao estoque
            </Checkbox>
            {error && (
              <Text role="alert" color="red.700" mt={3}>
                {error}
              </Text>
            )}
          </ModalBody>
          <ModalFooter flexWrap="wrap" gap={2}>
            <Button variant="ghost" onClick={onClose} isDisabled={pending}>
              Voltar
            </Button>
            <Button colorScheme="red" isLoading={pending} onClick={submit}>
              Cancelar e devolver {amount}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}

export function CancellationSummary({ sale }) {
  const done = sale.cancellationRefund === "REFUNDED";
  return (
    <Box
      bg={done ? "green.50" : "orange.50"}
      borderRadius="lg"
      p={4}
      role="status"
    >
      <Text fontWeight="bold">
        {done
          ? "Estorno confirmado pelo Mercado Pago"
          : sale.cancellationRefund === "REVIEW"
            ? "Estorno não localizado pelo Mercado Pago"
          : "Cancelamento em andamento"}
      </Text>
      {sale.cancellationRefund === "REVIEW" && (
        <Text>Confira a conexão com o Mercado Pago antes de retomar.</Text>
      )}
      {sale.cancellationLabel === "PENDING" && (
        <Text>Cancelamento da etiqueta pendente</Text>
      )}
      {sale.cancellationLabel === "REQUESTED" && (
        <Text>Cancelamento da etiqueta solicitado</Text>
      )}
      {sale.cancellationLabel === "CANCELED" && <Text>Etiqueta cancelada</Text>}
      {done && (
        <Text>
          {sale.cancellationRestock ? "Estoque reposto" : "Estoque mantido"}
        </Text>
      )}
    </Box>
  );
}
