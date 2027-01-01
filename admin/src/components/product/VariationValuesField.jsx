import { useRef, useState } from "react";
import {
  Box,
  Button,
  Flex,
  Popover,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  Select,
  Tag,
  TagCloseButton,
  TagLabel,
  Text,
} from "@chakra-ui/react";
import { FiCheck, FiPlus } from "react-icons/fi";
import { optionSuggestions, sizeSuggestions } from "./VariationOptionSelect.jsx";
import PickerSearch, { pickerRowHeight } from "./PickerSearch.jsx";

const normalize = (value) =>
  String(value).trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

export default function VariationValuesField({ name, values, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [sizeType, setSizeType] = useState("Roupas");
  const [removed, setRemoved] = useState([]);
  const searchRef = useRef(null);
  const isSize = normalize(name) === "tamanho";
  const preset = isSize
    ? sizeSuggestions[sizeType]
    : Object.hasOwn(optionSuggestions, name) ? optionSuggestions[name] : [];
  const search = normalize(query);
  const selected = new Set(values.map(normalize));
  const dismissed = new Set(removed.map(normalize));
  const suggestions = preset.filter((value) =>
    (!dismissed.has(normalize(value)) || Boolean(search)) &&
    normalize(value).includes(search),
  );
  const exact = preset.find((value) => normalize(value) === search);
  const candidate = exact || query.trim();
  const canAdd = Boolean(search) && !selected.has(search);

  function addTypedValue() {
    if (!canAdd) return;
    toggle(candidate);
    searchRef.current?.focus();
  }

  function toggle(value) {
    const key = normalize(value);
    if (selected.has(key)) {
      onChange(values.filter((item) => normalize(item) !== key));
      setRemoved((current) => [...current, value]);
    } else {
      onChange([...values, value]);
      setRemoved((current) => current.filter((item) => normalize(item) !== key));
    }
    setQuery("");
  }

  function remove(value) {
    onChange(values.filter((item) => normalize(item) !== normalize(value)));
    setRemoved((current) => [...current, value]);
  }

  return (
    <Box>
      <Flex align="center" gap={2} wrap="wrap" minH="38px">
        {values.map((value) => (
          <Tag key={value} size="lg" colorScheme="brand" borderRadius="md" py={1}>
            <TagLabel>{value}</TagLabel>
            <TagCloseButton type="button" aria-label={`Remover ${value}`} onClick={() => remove(value)} />
          </Tag>
        ))}
        <Popover
          isOpen={open}
          onOpen={() => setOpen(true)}
          onClose={() => { setOpen(false); setQuery(""); }}
          initialFocusRef={searchRef}
          placement="bottom-start"
          isLazy
        >
          <PopoverTrigger>
            <Button
              type="button"
              size="sm"
              variant="link"
              colorScheme="brand"
              minH={9}
              leftIcon={<FiPlus />}
            >
              Adicionar valor
            </Button>
          </PopoverTrigger>
          <PopoverContent w="280px" maxW="80vw" borderRadius="lg" boxShadow="lg">
            <PopoverBody p={2}>
              {isSize && (
                <Select
                  size="sm"
                  mb={2}
                  aria-label="Tipo de tamanho"
                  value={sizeType}
                  onChange={(event) => { setSizeType(event.target.value); setQuery(""); }}
                >
                  {Object.keys(sizeSuggestions).map((type) => <option key={type}>{type}</option>)}
                </Select>
              )}
              <PickerSearch
                  inputRef={searchRef}
                  label={`Buscar valor de ${name}`}
                  placeholder="Buscar ou digitar valor"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter") return;
                    event.preventDefault();
                    event.stopPropagation();
                    addTypedValue();
                  }}
              />
              {canAdd && (
                <Button
                  type="button"
                  mt={2}
                  w="full"
                  variant="ghost"
                  bg="brand.50"
                  color="brand.700"
                  justifyContent="flex-start"
                  leftIcon={<FiPlus />}
                  h={pickerRowHeight}
                  fontSize="sm"
                  onClick={addTypedValue}
                >
                  <Text as="span" isTruncated>Adicionar “{candidate}”</Text>
                </Button>
              )}
              <Box maxH="220px" overflowY="auto" mt={2}>
                {suggestions.filter((item) => !canAdd || item !== exact).map((value) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    h={pickerRowHeight}
                    fontWeight="normal"
                    variant="ghost"
                    colorScheme="gray"
                    w="full"
                    justifyContent="space-between"
                    aria-pressed={selected.has(normalize(value))}
                    onClick={() => toggle(value)}
                  >
                    {value}
                    {selected.has(normalize(value)) && <FiCheck color="var(--chakra-colors-brand-600)" />}
                  </Button>
                ))}
              </Box>
            </PopoverBody>
          </PopoverContent>
        </Popover>
      </Flex>
    </Box>
  );
}
