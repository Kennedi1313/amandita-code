import { mergeVariations } from "./mergeVariations.js";
import VariationOptionSelect, { optionSuggestions } from "./VariationOptionSelect.jsx";
import VariationValuesField from "./VariationValuesField.jsx";
import { ProductDrawerActions } from "./ProductDrawer.jsx";
import { useRef, useState } from "react";
import { Box, Button, Flex, IconButton, Input, Stack, Text } from "@chakra-ui/react";
import { FiCheck, FiEdit2, FiX } from "react-icons/fi";

const lower = (text) => String(text).trim().toLocaleLowerCase("pt-BR");
const unique = (items) => [
  ...new Map(items.filter(Boolean).map((item) => [lower(item), item])).values(),
];
const group = (id, name, custom = false) => ({ id, name, custom, items: [] });
export const signature = (options = {}) =>
  JSON.stringify(
    Object.entries(options)
      .map(([k, v]) => [lower(k), lower(v)])
      .sort(),
  );

export default function VariationGenerator({ rows, onAdd, showActions = true }) {
  const [editing, setEditing] = useState(null);
  const nextGroupId = useRef(0);
  const [groups, setGroups] = useState(() => {
    const structured = rows.filter(
      (row) => row.options && !Object.hasOwn(row.options, "opcao"),
    );
    const attributes = [
      ...new Set(structured.flatMap((row) => Object.keys(row.options))),
    ];
    return attributes.map((name) => ({
      id: "existing:" + name,
      name,
      items: unique(structured.map((row) => row.options[name])),
      original: name,
      custom: !Object.hasOwn(optionSuggestions, name),
    }));
  });
  const update = (index, patch) =>
    setGroups(groups.map((g, i) => (i === index ? { ...g, ...patch } : g)));
  const names = groups.map((g) => lower(g.name));
  const values = groups.map((g) => g.items);
  const count = groups.length ? values.reduce((n, v) => n * v.length, 1) : 0;
  const repeated = new Set(names).size !== names.length;
  const originals = new Set(rows.flatMap((row) => Object.keys(row.options || {})));
  const source = (g) => g.original || g.name;
  const projected = new Map();
  const removedIndexes = [];
  rows.forEach((row, index) => {
    if (Object.hasOwn(row.options, "opcao")) return;
    const entries = groups.flatMap((g) => {
      const value = row.options[source(g)];
      return value ? [[g.name, value]] : [];
    });
    const deleted = groups.some((g) => {
      const value = row.options[source(g)];
      return value && !g.items.some((item) => lower(item) === lower(value));
    });
    if (!entries.length || deleted) {
      removedIndexes.push(index);
      return;
    }
    const options = Object.fromEntries(entries);
    const key = signature(options);
    if (!projected.has(key)) projected.set(key, { key, options, indexes: [] });
    projected.get(key).indexes.push(index);
  });
  const quantities = {};
  const single = !groups.length && rows.length && removedIndexes.length === rows.length
    ? mergeVariations(rows, removedIndexes)
    : null;
  const deleted = single ? [] : [...removedIndexes];
  const replacements = {};
  const existing = new Set();
  const retained = [];
  for (const { key, indexes, options } of projected.values()) {
    const { index, quantity } = mergeVariations(rows, indexes);
    if (indexes.length > 1) quantities[index] = quantity;
    removedIndexes.push(...indexes.filter((i) => i !== index));
    existing.add(key);
    retained.push({ index, options });
    if (signature(rows[index].options) !== key ||
        Object.keys(options).some((name) => !Object.hasOwn(rows[index].options, name))) {
      replacements[index] = options;
    }
  }
  const generated = count && count <= 200 && !repeated && !names.includes("")
    ? groups.reduce(
        (list, group, index) => list.flatMap((options) =>
          values[index].map((value) => ({ ...options, [group.name.trim()]: value })),
        ),
        [{}],
      )
    : [];

  const combinations = [];
  const assigned = new Set();
  for (const options of generated) {
    if (existing.has(signature(options))) continue;
    // Preserve intentional gaps in the existing size/color matrix.
    const hasNewValue = groups.some((g) =>
      !originals.has(source(g)) || !rows.some((row) =>
        lower(row.options[source(g)]) === lower(options[g.name]),
      ),
    );
    if (!hasNewValue) continue;
    const match = retained.find((item) =>
      !assigned.has(item.index) &&
      Object.entries(item.options).every(([key, value]) => options[key] === value),
    );
    if (match) {
      replacements[match.index] = options;
      assigned.add(match.index);
    } else combinations.push(options);
  }
  const merging = Boolean(single && rows.length > 1) || Object.keys(quantities).length > 0;
  const overflow = [...Object.values(quantities), single?.quantity].some(
    (value) => Number(value) > 2147483647,
  );
  const changedCount = Object.keys(replacements).length;

  const invalidName = editing && (!editing.name.trim() || groups.some((item) =>
    item.id !== editing.id && lower(item.name) === lower(editing.name),
  ));
  function confirmName(index) {
    if (invalidName) return;
    update(index, { name: editing.name.trim() });
    setEditing(null);
  }
  const actions = showActions && (
    <ProductDrawerActions>
      <Button
        type="button"
        colorScheme="brand"
        isDisabled={Boolean(editing) || overflow || repeated || count > 200 ||
          groups.some((g) => !g.items.length && !g.original) || (!combinations.length && !removedIndexes.length && !changedCount)}
        onClick={() => onAdd(combinations, removedIndexes, replacements, {
          quantities, merging, single, deleted,
        })}
      >
        {removedIndexes.length || changedCount ? "Revisar alterações" : combinations.length === 1
          ? "Adicionar 1 variação"
          : combinations.length > 1 ? `Adicionar ${combinations.length} variações` : "Adicionar variações"}
      </Button>
    </ProductDrawerActions>
  );
  const picker = (
    <VariationOptionSelect
      selectedNames={names}
      onSelect={(name, customName) => {
        setGroups((current) => [
          ...current,
          group("new:" + nextGroupId.current++, name === "Outra opção" ? customName : name, name === "Outra opção"),
        ]);
      }}
    />
  );
  return (
    <Stack spacing={4} minH="100%">
      {overflow && <Text color="red.700">A soma dos estoques ultrapassa o limite permitido.</Text>}
      {!groups.length ? (
        <>
          <Flex wrap="wrap" gap={2}>
            {["Cor", "Tamanho", "Material", "Aro"].map((name) => (
              <Button key={name} type="button" variant="outline" colorScheme="gray" size="sm"
                onClick={() => setGroups([group("new:" + nextGroupId.current++, name)])}>
                {name}
              </Button>
            ))}
          </Flex>
          {picker}
          {deleted.length > 0 && (
            <Text color="orange.800" fontSize="sm">Todas as opções serão removidas.</Text>
          )}
          {actions}
        </>
      ) : (
        <>
          <Text fontWeight="semibold">
            {rows.length ? "Opções do produto" : "Opções do cliente"}
          </Text>
          {groups.map((g, i) => {
            return (
              <Box key={g.id} borderWidth="1px" borderColor="line" borderRadius="xl" p={4} bg="white">
                <Flex align="center" gap={2} mb={3}>
                  {editing?.id === g.id ? (
                    <>
                      <Input
                        autoFocus
                        flex={1}
                        minW={0}
                        borderRadius="lg"
                        aria-label="Nome da opção"
                        value={editing.name}
                        isInvalid={Boolean(invalidName)}
                        onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                        onKeyDown={(event) => {
                          if (!["Escape", "Enter"].includes(event.key)) return;
                          event.preventDefault();
                          event.stopPropagation();
                          if (event.key === "Escape") setEditing(null);
                          else confirmName(i);
                        }}
                      />
                      <IconButton
                        type="button" size="sm" variant="ghost"
                        aria-label="Salvar nome" icon={<FiCheck />}
                        isDisabled={Boolean(invalidName)}
                        onClick={() => confirmName(i)}
                      />
                      <IconButton
                        type="button" size="sm" variant="ghost" colorScheme="gray"
                        aria-label="Cancelar edição" icon={<FiX />}
                        onClick={() => setEditing(null)}
                      />
                    </>
                  ) : (
                    <>
                      <Text fontWeight="semibold" overflowWrap="anywhere">{g.name}</Text>
                      {g.custom && (
                        <IconButton
                          type="button" size="sm" variant="ghost" colorScheme="gray"
                          aria-label={`Editar nome de ${g.name}`} icon={<FiEdit2 />}
                          onClick={() => setEditing({ id: g.id, name: g.name })}
                        />
                      )}
                      <IconButton
                        ml="auto" type="button" size="sm" variant="ghost" colorScheme="gray"
                        aria-label={`Remover opção ${g.name}`} icon={<FiX />}
                        onClick={() => setGroups((current) => current.filter((item) => item.id !== g.id))}
                      />
                    </>
                  )}
                </Flex>
                <VariationValuesField
                  name={g.name}
                  values={g.items}
                  onChange={(items) => update(i, { items })}
                />
              </Box>
            );
          })}
          {picker}
          {combinations.length > 0 && (
            <Box bg="gray.50" borderRadius="lg" p={3}>
              <Text fontSize="sm" fontWeight="semibold">
                {combinations.length === 1 ? "1 nova variação" : `${combinations.length} novas variações`}
              </Text>
              <Text mt={1} fontSize="sm" color="muted" noOfLines={2}>
                {combinations.slice(0, 3).map((options) => Object.values(options).join(" / ")).join(" · ")}
                {combinations.length > 3 ? " · …" : ""}
              </Text>
            </Box>
          )}
          {!merging && changedCount > 0 && (
            <Text fontSize="sm" color="muted">
              {changedCount === 1 ? "1 variação existente será atualizada" : `${changedCount} variações existentes serão atualizadas`}
            </Text>
          )}
          {deleted.length > 0 && (
            <Box bg="orange.50" borderRadius="lg" p={3}>
              <Text fontSize="sm" color="orange.800" fontWeight="semibold">
                {deleted.length === 1 ? "1 variação será removida" : `${deleted.length} variações serão removidas`}
              </Text>
            </Box>
          )}
          {repeated && (
            <Text color="red.700">Use nomes diferentes para as opções.</Text>
          )}
          {count > 200 && (
            <Text color="red.700">Adicione até 200 combinações por vez.</Text>
          )}
          {actions}
        </>
      )}
    </Stack>
  );
}
