import { Flex, Input } from "@chakra-ui/react";
import { FiSearch } from "react-icons/fi";

// Category rows use a 14px label with 1.5 line height and 8px on each side.
export const pickerRowHeight = "2.3125rem";

export default function PickerSearch({ inputRef, label, ...props }) {
  return (
    <Flex
      align="center"
      gap={2}
      px={3}
      w="full"
      h={pickerRowHeight}
      bg="white"
      borderWidth="1px"
      borderColor="gray.300"
      borderRadius="lg"
      color="gray.500"
      _focusWithin={{
        borderColor: "brand.500",
        boxShadow: "0 0 0 1px var(--chakra-colors-brand-500)",
      }}
    >
      <FiSearch size={18} aria-hidden="true" />
      <Input
        ref={inputRef}
        variant="unstyled"
        h="full"
        flex={1}
        minW={0}
        color="ink"
        fontSize="md"
        aria-label={label}
        placeholder={label}
        {...props}
      />
    </Flex>
  );
}
