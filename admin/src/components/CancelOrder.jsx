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
import { cancelOrder, dismissCancellationRequest } from "../services/product-client.js";
import { errorNotification } from "../services/notification.js";

export default function CancelOrder({ sale, amount, onChange, disabled }) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [restock, setRestock] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  if (!sale) return null;
  const retry = sale.status === "CANCELANDO";
  const complete = sale.cancellationRefund === "REFUNDED";
  const checkLabel = sale.status === "CANCELADO" && sale.cancellationLabel === "REQUESTED";
  const requested = sale.cancellationRefund === "REQUESTED";
  async function dismiss() {
    setPending(true);
    try {
      await dismissCancellationRequest(sale.id);
      onChange({ ...sale, cancellationRefund: null });
    } catch {
      errorNotification("Não foi possível atualizar", "Tente novamente.");
    } finally {
      setPending(false);
    }
  }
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
        {checkLabel ? "Consultar etiqueta" : "Concluir cancelamento manual"}
      </Button>
    );
  if (requested) {
    return (
      <Flex gap={2}>
        <Button size="sm" variant="ghost" isDisabled={pending} onClick={dismiss}>Recusar</Button>
        <Button size="sm" colorScheme="red" onClick={onOpen}>Revisar solicitação</Button>
        <Modal isOpen={isOpen} isCentered onClose={pending ? () => {} : onClose}>
          <ModalOverlay />
          <ModalOverlay />
          <ModalContent mx={3}>
            <ModalHeader>Cancelar pedido #{sale.id}?</ModalHeader>
            <ModalBody>
              <Text>
                Devolva {amount} {sale.paymentMethod === "MERCADO_PAGO"
                  ? "no Mercado Pago" : "pelo meio de pagamento usado"} após cancelar.
              </Text>
              <Checkbox mt={4} isChecked={restock} onChange={(e) => setRestock(e.target.checked)}>
                Devolver produtos ao estoque
              </Checkbox>
              {error && <Text role="alert" color="red.700">{error}</Text>}
            </ModalBody>
            <ModalFooter gap={2}>
              <Button variant="ghost" onClick={onClose}>Voltar</Button>
              <Button colorScheme="red" isLoading={pending} onClick={submit}>Cancelar pedido</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Flex>
    );
  }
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
              Devolva <strong>{amount}</strong> {sale.paymentMethod === "MERCADO_PAGO"
                ? "no Mercado Pago" : "pelo meio de pagamento usado"} após cancelar.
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
              Cancelar pedido
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}

export function CancellationSummary({ sale }) {
  const done = sale.cancellationRefund === "REFUNDED";
  const manual = sale.cancellationRefund === "MANUAL";
  const requested = sale.cancellationRefund === "REQUESTED";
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
          : manual
            ? "Pedido cancelado"
            : requested
              ? "Cliente solicitou cancelamento"
          : sale.cancellationRefund === "REVIEW"
            ? "Estorno não localizado pelo Mercado Pago"
          : "Cancelamento em andamento"}
      </Text>
      {manual && <Text>
        {sale.paymentMethod === "MERCADO_PAGO"
          ? "Faça a devolução do dinheiro no Mercado Pago."
          : "Faça a devolução pelo meio de pagamento usado."}
      </Text>}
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
      {(done || manual) && (
        <Text>
          {sale.cancellationRestock ? "Estoque reposto" : "Estoque mantido"}
        </Text>
      )}
    </Box>
  );
}
