// Development-only interactive reference for tokens and component states.
import {
  Badge,
  Box,
  Button,
  Card,
  CloseButton,
  Drawer,
  Field,
  HStack,
  Input,
  Menu,
  Portal,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Tooltip } from "@/components/ui/tooltip";
import { design } from "@/theme/design-tokens";
export default function DesignSystemPage() {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState("Chưa chọn");
  return (
    <Stack gap="8" maxW="1440px" mx="auto">
      <PageHeader
        eyebrow="Development / Obsidian Amber"
        title="Design system"
        description="Bảng tham chiếu token và trạng thái tương tác của TeamHub."
      />
      <SimpleGrid columns={{ base: 2, md: 4, lg: 6 }} gap="3">
        {Object.entries(design.colors).map(([name, value]) => (
          <Stack key={name} gap="2">
            <Box
              h="48px"
              bg={name}
              borderWidth="1px"
              borderColor="border.subtle"
              rounded="md"
            />
            <Text textStyle="body-sm" overflowWrap="anywhere">
              {name}
            </Text>
            <Text textStyle="label-sm" color="fg.muted">
              {value}
            </Text>
          </Stack>
        ))}
      </SimpleGrid>
      <Card.Root>
        <Card.Body gap="4">
          <Card.Title as="h2">Typography</Card.Title>
          {Object.entries(design.typography).map(([name]) => (
            <Text key={name} textStyle={name}>
              {name} · Cộng tác cùng TeamHub
            </Text>
          ))}
        </Card.Body>
      </Card.Root>
      <Card.Root>
        <Card.Body gap="5">
          <Card.Title as="h2">Buttons & badges</Card.Title>
          <HStack flexWrap="wrap">
            <Button onClick={() => setOpen(true)}>Mở drawer mẫu</Button>
            <Button
              variant="outline"
              onClick={() => setChoice("Đã thử nút phụ")}
            >
              Nút phụ
            </Button>
            <Tooltip label="Thông tin bổ sung">
              <Button
                variant="ghost"
                onClick={() => setChoice("Đã thử nút ghost")}
              >
                Tooltip mẫu
              </Button>
            </Tooltip>
            <Button disabled>Chưa khả dụng</Button>
            <Badge>Bản demo</Badge>
            <Badge variant="outline">Trung tính</Badge>
          </HStack>
          <Text role="status">{choice}</Text>
          <Menu.Root onSelect={({ value }) => setChoice(value)}>
            <Menu.Trigger asChild>
              <Button variant="outline" alignSelf="start">
                Mở menu mẫu
              </Button>
            </Menu.Trigger>
            <Portal>
              <Menu.Positioner>
                <Menu.Content>
                  <Menu.Item value="Lựa chọn A">Lựa chọn A</Menu.Item>
                  <Menu.Item value="Lựa chọn B">Lựa chọn B</Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Portal>
          </Menu.Root>
        </Card.Body>
      </Card.Root>
      <Card.Root>
        <Card.Body gap="5">
          <Card.Title as="h2">Fields</Card.Title>
          <Field.Root>
            <Field.Label>Tên hiển thị</Field.Label>
            <Input placeholder="Nhập tên của bạn" />
            <Field.HelperText>Ví dụ trường nhập thông thường.</Field.HelperText>
          </Field.Root>
          <Field.Root invalid>
            <Field.Label>Tên dự án</Field.Label>
            <Input placeholder="Tên dự án" />
            <Field.ErrorText>Vui lòng nhập tên dự án.</Field.ErrorText>
          </Field.Root>
          <Field.Root disabled>
            <Field.Label>Trường vô hiệu hóa</Field.Label>
            <Input value="Chưa khả dụng" readOnly />
          </Field.Root>
        </Card.Body>
      </Card.Root>
      <Drawer.Root open={open} onOpenChange={(event) => setOpen(event.open)}>
        <Portal>
          <Drawer.Backdrop />
          <Drawer.Positioner>
            <Drawer.Content>
              <Drawer.Header>
                <Drawer.Title>Drawer mẫu</Drawer.Title>
              </Drawer.Header>
              <Drawer.Body>Đóng bằng Escape hoặc nút đóng.</Drawer.Body>
              <Drawer.CloseTrigger asChild>
                <CloseButton aria-label="Đóng drawer mẫu" />
              </Drawer.CloseTrigger>
            </Drawer.Content>
          </Drawer.Positioner>
        </Portal>
      </Drawer.Root>
    </Stack>
  );
}
