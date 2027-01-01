import { useFormikContext } from "formik";
import ProductDrawer, { ProductDrawerActions } from "./ProductDrawer.jsx";
import { useState } from "react";
import {
  Box,
  Button,
  Flex,
  Grid,
  Input,
  Text,
  Select,
  Checkbox,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  IconButton,
  Portal,
} from "@chakra-ui/react";
import {
  FiPlus,
  FiChevronRight,
  FiMoreHorizontal,
  FiTrash2,
  FiDollarSign,
  FiPercent,
  FiPackage,
} from "react-icons/fi";
import PriceInput from "./PriceInput.jsx";
import VariationGenerator, { signature } from "./VariationGenerator.jsx";

export const prepareSimpleVariationsForSave = (rows = []) =>
  rows
    .filter((row) =>
      Object.values(row.options || {}).every((v) => String(v).trim()),
    )
    .map(({ id, sku, options, price, quantity, promo }) => ({
      id,
      sku,
      options,
      price: price || "0,00",
      quantity: String(quantity ?? "0"),
      promo: Number(promo || 0),
    }));
const label = (row) => Object.entries(row.options || {})
  .map(([name, value]) => name === "opcao" ? value : `${name}: ${value}`)
  .join(" · ");
export default function ProductVariationEditor({
  value: rows,
  onChange,
  initialPrice,
  initialPromo,
}) {
  const { setFieldValue } = useFormikContext();
  const [mode, setMode] = useState(null);
  const [edit, setEdit] = useState(null);
  const [previous, setPrevious] = useState(null);
  const [field, setField] = useState("price");
  const [amount, setAmount] = useState("");
  const [selected, setSelected] = useState([]);
  const [inline, setInline] = useState(null);

  const [batch, setBatch] = useState(null);
  function setBatchValue(key, value) {
    setBatch((current) => ({ ...current, [key]: value }));
  }
  function finishBatch() {
    if (batch.single) {
      const winner = rows[batch.single.index];
      setFieldValue("price", winner.price, false);
      setFieldValue("promo", winner.promo || 0, false);
      setFieldValue("quantity", batch.single.quantity, false);
    }
    const added = batch.options.map((options) => ({
      options,
      price: batch.overrides?.[signature(options)]?.price ?? batch.price,
      quantity: batch.overrides?.[signature(options)]?.quantity ?? (batch.quantity || "0"),
      promo: rows.length ? 0 : Number(initialPromo || 0),
    }));
    const retained = rows
      .map((row, index) => batch.replacements[index]
        ? {
            ...row,
            options: batch.replacements[index],
            quantity: batch.quantities[index] ?? row.quantity,
          }
        : row)
      .filter((_, index) => !batch.removedIndexes.includes(index));
    apply([...retained, ...added]);
  }
  function apply(next) {
    setBatch(null);
    setSelected([]);
    setInline(null);
    setPrevious(rows);
    onChange(next);
    setMode(null);
  }
  const valid =
    field === "price"
      ? Number(amount.replace(/\D/g, "")) > 0
      : /^\d+$/.test(amount) && (field !== "promo" || Number(amount) <= 100);
  return (
    <Box mt={3} pt={3} borderTopWidth={rows.length ? 0 : "1px"}>
      <Flex gap={2} align="center" wrap="wrap" mb={rows.length ? 3 : 0}>
        <Text fontWeight="semibold" mr="auto">
          {rows.length
            ? rows.length + " " + (rows.length === 1 ? "variação" : "variações")
            : "Variações"}
        </Text>
        {previous && (
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => {
              setBatch(null);
              onChange(previous);
              setPrevious(null);
            }}
          >
            Desfazer
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          leftIcon={<FiPlus />}
          onClick={() => setMode("add")}
        >
          {rows.length ? "Adicionar" : "Adicionar opções"}
        </Button>
      </Flex>
      {rows.length > 0 && (
        <Box>
          <Flex align="center" gap={3} py={2}>
            <Checkbox
              isChecked={selected.length === rows.length}
              isIndeterminate={
                selected.length > 0 && selected.length < rows.length
              }
              onChange={(e) => {
                setInline(null);
                setSelected(e.target.checked ? rows.map((_, i) => i) : []);
              }}
            >
              {selected.length
                ? selected.length + " selecionadas"
                : "Selecionar todas"}
            </Checkbox>
            {selected.length > 0 && (
              <>
                <Menu>
                  <MenuButton
                    as={IconButton}
                    size="sm"
                    variant="ghost"
                    aria-label="Ações em lote"
                    icon={<FiMoreHorizontal />}
                  />
                  <Portal>
                    <MenuList zIndex={1600}>
                      {[
                        ["price", "Modificar preço", FiDollarSign],
                        ["promo", "Modificar promoção", FiPercent],
                        ["quantity", "Modificar estoque", FiPackage],
                        ["delete", "Excluir", FiTrash2],
                      ].map(([key, name, Icon]) => (
                        <MenuItem
                          key={key}
                          icon={<Icon />}
                          onClick={() => {
                            if (key === "delete") {
                              apply(rows.filter((_, index) => !selected.includes(index)));
                            } else {
                              setInline(key);
                              setAmount("");
                            }
                          }}
                        >
                          {name}
                        </MenuItem>
                      ))}
                    </MenuList>
                  </Portal>
                </Menu>
              </>
            )}
          </Flex>
          {inline && selected.length > 0 && (
            <Box bg="gray.50" rounded="lg" p={3} mb={3}>
              {inline === "delete" ? (
                <Text fontSize="sm">Excluir {selected.length} variações?</Text>
              ) : (
                <>
                  {inline === "price" ? (
                    <PriceInput
                      id="selected-price"
                      label="Novo preço"
                      value={amount}
                      onChange={setAmount}
                    />
                  ) : (
                    <Box as="label" display="block">
                      {inline === "promo"
                        ? "Nova promoção (%)"
                        : "Novo estoque"}
                      <Input
                        mt={2}
                        inputMode="numeric"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                    </Box>
                  )}
                </>
              )}
              <Flex mt={3} gap={2}>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setInline(null)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  colorScheme={inline === "delete" ? "red" : "brand"}
                  isDisabled={
                    inline !== "delete" &&
                    (inline === "price"
                      ? !Number(amount.replace(/\D/g, ""))
                      : !/^\d+$/.test(amount) ||
                        (inline === "promo" && Number(amount) > 100))
                  }
                  onClick={() =>
                    apply(
                      inline === "delete"
                        ? rows.filter((_, i) => !selected.includes(i))
                        : rows.map((r, i) =>
                            selected.includes(i)
                              ? { ...r, [inline]: amount }
                              : r,
                          ),
                    )
                  }
                >
                  {inline === "delete" ? "Excluir" : "Aplicar"}
                </Button>
              </Flex>
            </Box>
          )}
          {rows.map((row, index) => (
            <Flex
              key={row.id ?? index}
              align="center"
              gap={3}
              borderTopWidth="1px"
            >
              <Checkbox
                aria-label={"Selecionar " + label(row)}
                isChecked={selected.includes(index)}
                onChange={(e) => {
                  setInline(null);
                  setSelected((old) =>
                    e.target.checked
                      ? [...old, index]
                      : old.filter((i) => i !== index),
                  );
                }}
              />
              <Grid
                as="button"
                type="button"
                textAlign="left"
                flex={1}
                minW={0}
                templateColumns="minmax(0,1fr) auto auto 16px"
                gap={2}
                alignItems="center"
                py={3}
                fontSize="sm"
                _hover={{ bg: "gray.50" }}
                onClick={() => {
                  setEdit({ ...row, index });
                  setMode("edit");
                }}
              >
                <Text as="span" fontWeight="medium" overflowWrap="anywhere">
                  {label(row)}
                </Text>
                <Text as="span" whiteSpace="nowrap">
                  {row.price ? "R$ " + row.price : "Sem preço"}{" "}
                  {Number(row.promo) > 0 && "−" + row.promo + "%"}
                </Text>
                <Text
                  as="span"
                  color={Number(row.quantity) ? "gray.600" : "orange.700"}
                >
                  {Number(row.quantity) ? row.quantity + " un." : "Zerado"}
                </Text>
                <FiChevronRight />
              </Grid>
            </Flex>
          ))}
        </Box>
      )}
      {mode && (
        <ProductDrawer
          nested
          title={
            mode === "pricing"
              ? (batch?.options.length ? "Preço e estoque" : "Revisar alterações")
              : mode === "add"
                ? "Adicionar variações"
                : mode === "bulk"
                  ? "Editar todas"
                  : "Editar opção"
          }
          isOpen={!!mode}
          onClose={() => {
            setMode(null);
            setBatch(null);
          }}
        >
          {(mode === "add" || mode === "pricing") && (
            <Box hidden={mode === "pricing"}>
              <VariationGenerator
                rows={rows}
                showActions={mode === "add"}
                onAdd={(options, removedIndexes = [], replacements = {}, merge) => {
                  setBatch({
                    ...merge,
                    options,
                    removedIndexes,
                    replacements,
                    price:
                      batch?.price ?? (rows[0]?.price || initialPrice || ""),
                    quantity: batch?.quantity ?? "",
                  });
                  setMode("pricing");
                }}
              />
            </Box>
          )}
          {mode === "pricing" && batch && (
            <Box>
              <Box mb={5}>
                {batch.merging && (
                  <Text role="status" bg="orange.50" color="orange.900" rounded="lg" p={3} fontSize="sm">
                    As variações iguais serão unidas automaticamente. Os estoques serão
                    somados e o preço e o desconto mais usados juntos serão mantidos.
                  </Text>
                )}
                {batch.options.length > 0 && (
                  <Box mt={2} mb={5}>
                    <Text fontWeight="semibold" fontSize="lg">Preço e estoque das novas variações</Text>
                    <Text color="muted" fontSize="sm" mt={1}>
                      Os valores abaixo serão aplicados às combinações listadas.
                    </Text>

                  </Box>
                )}
                {Object.keys(batch.replacements).length > 0 && (
                  <Box mt={4}>
                    <Text fontWeight="semibold" mb={2}>Variações atualizadas</Text>
                    <Box overflowX="auto" borderWidth="1px" borderColor="line" rounded="lg">
                      <Box as="table" w="full" borderCollapse="collapse" fontSize="sm">
                        <Box as="thead" bg="gray.50" color="muted">
                          <Box as="tr">
                            <Box as="th" textAlign="left" px={3} py={2} fontWeight="medium">Variação</Box>
                            <Box as="th" textAlign="right" px={3} py={2} fontWeight="medium">Estoque</Box>
                          </Box>
                        </Box>
                        <Box as="tbody">
                          {Object.entries(batch.replacements).map(([index, options]) => (
                            <Box as="tr" key={index} borderTopWidth="1px" borderColor="line">
                              <Box as="td" px={3} py={3}>{Object.values(options).join(" / ")}</Box>
                              <Box as="td" px={3} py={3} textAlign="right" whiteSpace="nowrap">
                                {batch.quantities[index] ?? rows[index].quantity} un.
                              </Box>
                            </Box>
                          ))}
                        </Box>
                      </Box>
                    </Box>
                  </Box>
                )}
                {batch.deleted.length > 0 && (
                  <Box mt={4}>
                    <Text color="orange.800" fontWeight="medium">
                      Variações removidas ({batch.deleted.length})
                    </Text>
                    <Box mt={2} overflowX="auto" borderWidth="1px" borderColor="line" rounded="lg">
                      <Box as="table" w="full" borderCollapse="collapse" fontSize="sm">
                        <Box as="thead" bg="gray.50" color="muted">
                          <Box as="tr">
                            <Box as="th" textAlign="left" px={3} py={2} fontWeight="medium">Variação</Box>
                            <Box as="th" textAlign="right" px={3} py={2} fontWeight="medium">Estoque</Box>
                          </Box>
                        </Box>
                        <Box as="tbody">
                          {batch.deleted.map((index) => (
                            <Box as="tr" key={index} borderTopWidth="1px" borderColor="line">
                              <Box as="td" px={3} py={3}>{label(rows[index])}</Box>
                              <Box as="td" px={3} py={3} textAlign="right" whiteSpace="nowrap">
                                {rows[index].quantity} un.
                              </Box>
                            </Box>
                          ))}
                        </Box>
                      </Box>
                    </Box>
                  </Box>
                )}
              </Box>
              {batch.options.length > 0 && <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr" }} gap={4}>
                <Box minW={0}>
                  <PriceInput
                    id="batch-price"
                    label="Preço de venda"
                    value={batch.price}
                    onChange={(value) => setBatchValue("price", value)}
                  />
                </Box>
                <Box as="label">
                  Estoque por variação
                  <Input
                    mt={2}
                    inputMode="numeric"
                    placeholder="0"
                    value={batch.quantity}
                    onChange={(e) => {
                      if (/^\d*$/.test(e.target.value))
                        setBatchValue("quantity", e.target.value);
                    }}
                  />
                </Box>
              </Grid>}
              {batch.options.length > 0 && (
                <Box mt={5}>
                  <Text fontWeight="semibold" mb={3}>Variações ({batch.options.length})</Text>
                  <Box maxH="320px" overflowY="auto" borderWidth="1px" borderColor="line" rounded="lg">
                    {batch.options.map((options) => {
                      const key = signature(options);
                      const override = batch.overrides?.[key];
                      return (
                        <Box as="details" key={key} borderBottomWidth="1px" borderColor="line" p={3}>
                          <Box as="summary" cursor="pointer" fontSize="sm">
                            {Object.values(options).join(" / ")}
                            <Text as="span" ml={2} color="muted">
                              · {override?.quantity ?? (batch.quantity || "0")} un.
                            </Text>
                          </Box>
                          <Box mt={3}>
                            <PriceInput id={`variation-price-${key.replace(/[^a-z0-9]/gi, "")}`}
                              label="Preço desta variação"
                              value={override?.price ?? batch.price}
                              onChange={(price) => setBatch((current) => ({
                                ...current,
                                overrides: { ...current.overrides, [key]: { ...current.overrides?.[key], price } },
                              }))}
                            />
                            <Box as="label" fontSize="sm">
                              Estoque
                              <Input inputMode="numeric" mt={1}
                                value={override?.quantity ?? batch.quantity}
                                placeholder="0"
                                onChange={(event) => {
                                  const quantity = event.target.value;
                                  if (/^\d*$/.test(quantity)) setBatch((current) => ({
                                    ...current,
                                    overrides: { ...current.overrides, [key]: { ...current.overrides?.[key], quantity } },
                                  }));
                                }}
                              />
                            </Box>
                          </Box>
                        </Box>
                      );
                    })}
                  </Box>
                </Box>
              )}
              <ProductDrawerActions>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setMode("add")}
                >
                  Voltar
                </Button>
                <Button
                  type="button"
                  colorScheme="brand"
                  isDisabled={
                    (batch.options.length > 0 && !Number(String(batch.price).replace(/\D/g, ""))) ||
                    Number(batch.quantity) > 2147483647 ||
                    Object.values(batch.overrides || {}).some((value) =>
                      (value.price !== undefined && !Number(String(value.price).replace(/\D/g, ""))) ||
                      Number(value.quantity || 0) > 2147483647
                    )
                  }
                  onClick={finishBatch}
                >
                  Finalizar
                </Button>
              </ProductDrawerActions>
            </Box>
          )}
          {mode === "bulk" && (
            <>
              <Select
                mb={3}
                aria-label="Campo"
                value={field}
                onChange={(e) => {
                  setField(e.target.value);
                  setAmount("");
                }}
              >
                <option value="price">Preço</option>
                <option value="quantity">Estoque por variação</option>
                <option value="promo">Desconto (%)</option>
              </Select>
              {field === "price" ? (
                <PriceInput
                  id="bulk-price"
                  label="Novo preço"
                  value={amount}
                  onChange={setAmount}
                />
              ) : (
                <Input
                  aria-label="Novo valor"
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              )}
              <ProductDrawerActions>
                <Button
                  colorScheme="brand"
                  type="button"
                  isDisabled={!valid}
                  onClick={() =>
                    apply(rows.map((r) => ({ ...r, [field]: amount })))
                  }
                >
                  Aplicar às {rows.length} variações
                </Button>
              </ProductDrawerActions>
            </>
          )}
          {mode === "edit" && edit && (
            <>
              {Object.entries(edit.options).map(([k, v]) => (
                <Box as="label" display="block" mb={3} key={k}>
                  {k === "opcao" ? "Opção" : k}
                  <Input
                    value={v}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        options: { ...edit.options, [k]: e.target.value },
                      })
                    }
                  />
                </Box>
              ))}
              <PriceInput
                id="edit-price"
                label="Preço"
                value={edit.price}
                onChange={(price) => setEdit((old) => ({ ...old, price }))}
              />
              <Flex gap={3} my={4}>
                {["quantity", "promo"].map((key) => (
                  <Box key={key} as="label" flex={1}>
                    {key === "quantity" ? "Estoque" : "Desconto (%)"}
                    <Input
                      inputMode="numeric"
                      value={edit[key] ?? 0}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (
                          /^\d*$/.test(v) &&
                          (key !== "promo" || Number(v) <= 100)
                        )
                          setEdit({ ...edit, [key]: v });
                      }}
                    />
                  </Box>
                ))}
              </Flex>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setEdit((current) => ({ ...current, quantity: "0" }))
                }
              >
                Zerar estoque
              </Button>
              <ProductDrawerActions>
                <Button
                  type="button"
                  variant="ghost"
                  colorScheme="red"
                  onClick={() => apply(rows.filter((_, i) => i !== edit.index))}
                >
                  Remover
                </Button>
                <Button
                  type="button"
                  isDisabled={
                    !Number(String(edit.price).replace(/\D/g, "")) ||
                    Object.values(edit.options).some((v) => !v.trim()) ||
                    rows.some(
                      (r, i) =>
                        i !== edit.index &&
                        signature(r.options) === signature(edit.options),
                    )
                  }
                  onClick={() =>
                    apply(
                      rows.map((r, i) =>
                        i === edit.index
                          ? {
                              ...r,
                              price: edit.price,
                              quantity: String(edit.quantity ?? "0"),
                              promo: edit.promo || 0,
                              options: Object.fromEntries(
                                Object.entries(edit.options).map(([k, v]) => [
                                  k,
                                  v.trim(),
                                ]),
                              ),
                            }
                          : r,
                      ),
                    )
                  }
                >
                  Aplicar
                </Button>
              </ProductDrawerActions>
            </>
          )}
        </ProductDrawer>
      )}
    </Box>
  );
}
