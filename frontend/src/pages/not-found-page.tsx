// Unknown URLs and missing project identities share a safe recovery path.
import { Button, Stack, Text } from "@chakra-ui/react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/layout/page-header";
export function NotFoundPage() {
  return (
    <Stack gap="6" maxW="1440px" mx="auto">
      <PageHeader
        eyebrow="404"
        title="Không tìm thấy trang"
        description="Dự án hoặc đường dẫn này không tồn tại."
      />
      <Text color="fg.muted">Chọn một dự án trong danh mục để tiếp tục.</Text>
      <Button asChild alignSelf="start">
        <Link to="/projects">Về danh mục dự án</Link>
      </Button>
    </Stack>
  );
}
