import { useState } from "react";
import {
  Box,
  Button,
  FormControl,
  FormLabel,
  Input,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { saveShippingOrigin } from "../services/client.js";

const fields = [
  ["zip", "CEP"],
  ["street", "Rua ou avenida"],
  ["number", "Número"],
  ["district", "Bairro"],
  ["city", "Cidade"],
  ["state", "UF"],
  ["reference", "Complemento (opcional)"],
];

export default function ShippingOrigin({ address, onSave }) {
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const complete = fields.slice(0, 6).every(([key]) => address?.[key]?.trim());

  async function save(manual) {
    setBusy(manual ? "manual" : "sync");
    setMessage("");
    try {
      const { data } = await saveShippingOrigin(manual ? draft : null);
      onSave(data);
      setDraft(null);
      setMessage("Endereço de postagem salvo. Confira o frete na vitrine.");
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Não foi possível salvar. Confira os dados ou informe o endereço manualmente.",
      );
    } finally {
      setBusy("");
    }
  }

  return (
    <Stack mt={3} p={4} borderWidth="1px" borderRadius="md" spacing={3}>
      <Text fontWeight="semibold">Endereço de postagem</Text>
      {complete ? (
        <Text fontSize="sm">
          {address.street}, {address.number} — {address.district},{" "}
          {address.city}/{address.state} · CEP {address.zip}
        </Text>
      ) : (
        <Text color="orange.800" fontSize="sm">
          Falta o endereço de onde saem os pacotes. Sem ele o cliente não
          consegue calcular o frete.
        </Text>
      )}
      {draft ? (
        <>
          <Text fontSize="sm">
            Use o mesmo endereço autorizado no Melhor Envio.
          </Text>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
            {fields.map(([key, label]) => (
              <FormControl key={key}>
                <FormLabel>{label}</FormLabel>
                <Input
                  value={draft[key] || ""}
                  isDisabled={!!busy}
                  inputMode={key === "zip" ? "numeric" : "text"}
                  maxLength={key === "state" ? 2 : key === "zip" ? 9 : 150}
                  onChange={({ target }) =>
                    setDraft({
                      ...draft,
                      [key]:
                        key === "state"
                          ? target.value.toUpperCase()
                          : target.value,
                    })
                  }
                />
              </FormControl>
            ))}
          </SimpleGrid>
          <Button
            type="button"
            colorScheme="brand"
            isLoading={busy === "manual"}
            onClick={() => save(true)}
          >
            Salvar endereço de postagem
          </Button>
          <Button
            type="button"
            isDisabled={!!busy}
            onClick={() => {
              setDraft(null);
              setMessage("");
            }}
          >
            Cancelar
          </Button>
        </>
      ) : (
        <>
          <Button
            type="button"
            isLoading={busy === "sync"}
            onClick={() => save(false)}
          >
            Atualizar pelo Melhor Envio
          </Button>
          <Button
            variant="link"
            type="button"
            isDisabled={!!busy}
            onClick={() => {
              setDraft({ ...address });
              setMessage("");
            }}
          >
            {complete ? "Editar endereço" : "Informar manualmente"}
          </Button>
        </>
      )}
      {message && (
        <Text fontSize="sm" role="status">
          {message}
        </Text>
      )}
    </Stack>
  );
}
