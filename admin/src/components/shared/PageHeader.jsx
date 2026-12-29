import { Flex, Heading } from "@chakra-ui/react";

export default function PageHeader({ title, children }) {
  return (
    <Flex
      wrap="wrap"
      gap={3}
      align="center"
      justify="space-between"
      mb={{ base: 4, md: 6 }}
    >
      <Heading
        as="h1"
        fontSize={{ base: "2xl", md: "3xl" }}
        letterSpacing="tight"
      >
        {title}
      </Heading>
      {children}
    </Flex>
  );
}
