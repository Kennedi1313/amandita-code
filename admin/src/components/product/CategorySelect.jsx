import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Link,
  Popover,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  Text,
} from "@chakra-ui/react";
import { FiCheck, FiChevronDown, FiExternalLink, FiTag } from "react-icons/fi";
import { useField } from "formik";
import { flattenCategoryTree, getCategoryPathLabel } from "../../utils/categoryTree.js";
import { getCategories } from "../../services/client.js";
import PickerSearch, { pickerRowHeight } from "./PickerSearch.jsx";

const normalize = (value) =>
  String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

export default function CategorySelect({ categories = [], setCategories }) {
  const [field, meta, helpers] = useField("category");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const searchRef = useRef(null);
  const triggerRef = useRef(null);
  const listId = useId();
  const rows = useMemo(() => flattenCategoryTree(categories), [categories]);
  const selected = rows.find(({ category }) => category.path.split("/").pop() === field.value);
  const matches = rows.filter(({ category }) =>
    normalize(getCategoryPathLabel(category, categories)).includes(normalize(search.trim())),
  );

  useEffect(() => {
    let live = true;
    const refresh = () => getCategories().then(({ data }) => {
      if (live) setCategories(data);
    }).catch(() => {});
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      window.removeEventListener("focus", refresh);
    };
  }, [setCategories]);

  function choose(category) {
    if (!category) return;
    helpers.setValue(category.path.split("/").pop());
    helpers.setTouched(true, false);
    setOpen(false);
    setSearch("");
    setActive(0);
  }

  return (
    <FormControl isInvalid={Boolean(meta.touched && meta.error)}>
      <Flex align="center" justify="space-between" mb={2} gap={2}>
        <FormLabel htmlFor="product-category" m={0}>Categoria</FormLabel>
        <Link
          href="/dashboard/categories"
          target="_blank"
          rel="noopener noreferrer"
          display="inline-flex"
          alignItems="center"
          gap={1}
          fontSize="sm"
          fontWeight="semibold"
          color="brand.600"
        >
          Criar categoria
          <FiExternalLink aria-hidden="true" />
        </Link>
      </Flex>
      <Popover
        isOpen={open}
        onOpen={() => setOpen(true)}
        onClose={() => { setOpen(false); setSearch(""); helpers.setTouched(true, false); }}
        initialFocusRef={searchRef}
        returnFocusOnClose={false}
        placement="bottom-start"
        matchWidth
        isLazy
      >
        <PopoverTrigger>
          <Button
            ref={triggerRef}
            id="product-category"
            type="button"
            variant="outline"
            colorScheme="gray"
            w="full"
            h="48px"
            justifyContent="space-between"
            fontWeight="normal"
            bg="white"
            borderColor={open ? "brand.500" : "gray.300"}
            leftIcon={<FiTag />}
            rightIcon={<FiChevronDown />}
            onClick={() => { if (!open) { setSearch(""); setActive(0); } }}
          >
            <Text flex={1} textAlign="left" noOfLines={1} color={selected ? "ink" : "gray.500"}>
              {selected ? getCategoryPathLabel(selected.category, categories) : "Selecionar categoria"}
            </Text>
          </Button>
        </PopoverTrigger>
        <PopoverContent w="full" maxW="none" overflow="hidden" borderRadius="xl" boxShadow="lg">
          <PopoverBody p={0}>
            <Box p={2} borderBottomWidth="1px">
              <PickerSearch
                inputRef={searchRef}
                label="Buscar categoria"
                role="combobox"
                aria-label="Buscar categoria"
                aria-expanded={open}
                aria-controls={listId}
                aria-activedescendant={matches.length ? listId + "-" + active : undefined}
                value={search}
                onChange={(event) => { setSearch(event.target.value); setActive(0); }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    setActive((index) => Math.max(0, Math.min(matches.length - 1, index + (event.key === "ArrowDown" ? 1 : -1))));
                  }
                  if (event.key === "Enter") {
                    event.preventDefault();
                    event.stopPropagation();
                    if (matches[active]) choose(matches[active].category);
                  }
                }}
              />
            </Box>
            <Box role="listbox" id={listId} aria-label="Categorias" maxH="260px" overflowY="auto" p={1}>
              {!matches.length && <Text px={3} py={3} color="muted" fontSize="sm">Nenhuma categoria encontrada</Text>}
              {matches.map(({ category, depth }, index) => {
                const isSelected = selected?.category.id === category.id;
                return (
                  <Flex
                    key={category.id}
                    id={listId + "-" + index}
                    role="option"
                    aria-selected={isSelected}
                    align="center"
                    gap={2}
                    pl={search.trim() ? 3 : 3 + depth * 3}
                    pr={3}
                    minH={pickerRowHeight}
                    borderRadius="md"
                    cursor="pointer"
                    bg={index === active ? "brand.50" : "white"}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setActive(index)}
                    onClick={() => choose(category)}
                    ref={(element) => {
                      if (element && index === active && open) element.scrollIntoView({ block: "nearest" });
                    }}
                  >
                    <Box flex={1} minW={0}>
                      <Text fontSize="sm" fontWeight={isSelected ? "semibold" : "normal"}>{category.name}</Text>
                      {search.trim() && depth > 0 && (
                        <Text fontSize="xs" color="muted" noOfLines={1}>
                          {getCategoryPathLabel(category, categories)}
                        </Text>
                      )}
                    </Box>
                    {isSelected && <Box color="brand.600"><FiCheck /></Box>}
                  </Flex>
                );
              })}
            </Box>
          </PopoverBody>
        </PopoverContent>
      </Popover>
      {meta.touched && meta.error && <Text mt={1} color="red.700" fontSize="sm" role="alert">{meta.error}</Text>}
    </FormControl>
  );
}
