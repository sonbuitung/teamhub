// Consistent page title and supporting text.
import { Box, Heading, HStack, Stack, Text } from "@chakra-ui/react";
import { ShellIcon } from "./shell-primitives";
export function PageHeader({
  title,
  description,
  eyebrow,
  stitch = false,
  icon,
}: {
  title: string;
  description: string;
  eyebrow: string;
  stitch?: boolean;
  icon?: string;
}) {
  if (stitch)
    return (
      <HStack gap="3" align="center">
        {icon && (
          <Box
            boxSize="11"
            rounded="2xl"
            bg="shell.card"
            borderWidth="1px"
            borderColor="shell.border"
            color="shell.amber"
            display="flex"
            alignItems="center"
            justifyContent="center"
            flexShrink="0"
          >
            <ShellIcon name={icon} size={24} />
          </Box>
        )}
        <Stack gap="0.5">
          <Heading
            as="h1"
            fontFamily="'Plus Jakarta Sans Variable', sans-serif"
            fontSize={{ base: "22px", md: "24px" }}
            lineHeight="32px"
            fontWeight="700"
            letterSpacing="-0.025em"
            color="shell.fg"
          >
            {title}
          </Heading>
          <Text fontSize="12px" lineHeight="16px" color="shell.muted">
            {description}
          </Text>
        </Stack>
      </HStack>
    );
  return (
    <Stack gap="3">
      <Text textStyle="label-md" color="accent.fg" textTransform="uppercase">
        {eyebrow}
      </Text>
      <Heading
        as="h1"
        textStyle={{ base: "headline-xl-mobile", md: "headline-xl" }}
      >
        {title}
      </Heading>
      <Text color="fg.muted" maxW="640px" textStyle="body-lg">
        {description}
      </Text>
    </Stack>
  );
}
