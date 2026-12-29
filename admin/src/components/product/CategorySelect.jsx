import { useState } from "react";
import {
  Box,
  Button,
  Flex,
  FormLabel,
  Input,
  Select,
  Text,
} from "@chakra-ui/react";
import { useField } from "formik";
import {
  flattenCategoryTree,
  getCategoryPathLabel,
} from "../../utils/categoryTree.js";
import { createCategory } from "../../services/client.js";

export default function CategorySelect({ categories, setCategories }) {
  const [field, meta, helpers] = useField("category");
  const [name, setName] = useState(null);
  const [inside, setInside] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rows = flattenCategoryTree(categories);
  async function create() {
    if (!name?.trim() || busy) return;
    setBusy(true);
    try {
      const { data } = await createCategory({
        name: name.trim(),
        parentId: Number(inside) || null,
      });
      setCategories((old) => [...old, data]);
      helpers.setValue(data.path.split("/").pop());
      setName(null);
      setInside("");
      setError("");
    } catch (e) {
      setError(
        e.response?.data?.message || "Não foi possível criar a categoria.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Box>
      <Flex justify="space-between" align="center" mb={2}>
        <FormLabel htmlFor="product-category" mb={0}>
          Categoria
        </FormLabel>
        {name === null && (
          <Button
            variant="link"
            colorScheme="brand"
            type="button"
            onClick={() => setName("")}
          >
            + Nova categoria
          </Button>
        )}
      </Flex>
      <Select
        {...field}
        id="product-category"
        placeholder="Escolha uma categoria"
        isDisabled={name !== null}
      >
        {rows.map(({ category: c }) => (
          <option key={c.id} value={c.path.split("/").pop()}>
            {getCategoryPathLabel(c, categories)}
          </option>
        ))}
      </Select>
      {name !== null && (
        <Box mt={2} p={3} bg="gray.50" borderRadius="lg">
          <Input
            bg="white"
            autoFocus
            aria-label="Nome da categoria"
            placeholder="Nome da categoria"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void create();
              }
            }}
          />
          <Select
            bg="white"
            mt={2}
            aria-label="Criar dentro de"
            value={inside}
            onChange={(e) => setInside(e.target.value)}
          >
            <option value="">Nível principal</option>
            {rows.map(({ category: c }) => (
              <option key={c.id} value={c.id}>
                Dentro de {getCategoryPathLabel(c, categories)}
              </option>
            ))}
          </Select>
          <Flex justify="end" mt={2}>
            <Button
              type="button"
              variant="ghost"
              isDisabled={busy}
              onClick={() => {
                setName(null);
                setError("");
                setInside("");
              }}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              colorScheme="brand"
              isDisabled={!name.trim()}
              isLoading={busy}
              onClick={create}
            >
              Criar
            </Button>
          </Flex>
        </Box>
      )}
      {(error || (meta.touched && meta.error)) && (
        <Text color="red.700" role="alert">
          {error || meta.error}
        </Text>
      )}
    </Box>
  );
}
