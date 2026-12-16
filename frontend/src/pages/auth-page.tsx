// Obsidian Amber Login & Registration screen supporting Email/Password, Google Sign-In, and quick demo accounts.
import {
  Badge,
  Box,
  Button,
  CloseButton,
  Dialog,
  Field,
  Flex,
  Heading,
  HStack,
  Input,
  Portal,
  Stack,
  Text,
  chakra,
} from "@chakra-ui/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { useAuth } from "@/app/auth-context";
import { useI18n } from "@/app/i18n-context";
import { ShellIcon } from "@/components/layout/shell-primitives";

const loginSchema = z.object({
  email: z.string().trim().email("Nhập địa chỉ email hợp lệ"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Nhập họ tên tối thiểu 2 ký tự"),
  email: z.string().trim().email("Nhập địa chỉ email hợp lệ"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
});

const googleSchema = z.object({
  fullName: z.string().trim().min(2, "Nhập họ tên hiển thị"),
  email: z.string().trim().email("Nhập email Google hợp lệ"),
});

const DEMO_ACCOUNTS = [
  {
    label: "Hoàng Long",
    role: "Owner",
    email: "long.hoang@sis.hust.edu.vn",
  },
  {
    label: "Lê Minh Triết",
    role: "Admin",
    email: "triet.le@sis.hust.edu.vn",
  },
  {
    label: "Phạm Anh Tuấn",
    role: "Member",
    email: "tuan.pa2417065@sis.hust.edu.vn",
  },
];

const inputStyle = {
  bg: "shell.card",
  borderColor: "shell.border",
  color: "shell.fg",
  rounded: "12px",
  h: "42px",
  fontSize: "13px",
  _placeholder: { color: "shell.subtle" },
  _focusVisible: { borderColor: "shell.amber", outlineColor: "shell.amber" },
};

export function AuthPage({ mode = "login" }: { mode?: "login" | "register" }) {
  const { login, register: registerAccount, loginWithGoogle } = useAuth();
  const { lang, setLang, t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo =
    (location.state as { from?: string } | null)?.from ?? "/projects";

  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleOpen, setGoogleOpen] = useState(false);

  const loginForm = useForm({
    defaultValues: { email: "", password: "" },
  });
  const registerForm = useForm({
    defaultValues: { fullName: "", email: "", password: "" },
  });
  const googleForm = useForm({
    defaultValues: {
      fullName: "Sinh viên HUST",
      email: "sinhvien.hust@gmail.com",
    },
  });

  const handleLogin = loginForm.handleSubmit(async (values) => {
    setServerError("");
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) =>
        loginForm.setError(issue.path[0] as "email" | "password", {
          message: issue.message,
        }),
      );
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(parsed.data.email, parsed.data.password);
      if (user.preferred_language) setLang(user.preferred_language);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setSubmitting(false);
    }
  });

  const handleRegister = registerForm.handleSubmit(async (values) => {
    setServerError("");
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) =>
        registerForm.setError(
          issue.path[0] as "fullName" | "email" | "password",
          { message: issue.message },
        ),
      );
      return;
    }
    setSubmitting(true);
    try {
      await registerAccount({
        email: parsed.data.email,
        fullName: parsed.data.fullName,
        password: parsed.data.password,
        preferredLanguage: lang,
      });
      navigate("/projects", { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Đăng ký thất bại");
    } finally {
      setSubmitting(false);
    }
  });

  const handleGoogleSubmit = googleForm.handleSubmit(async (values) => {
    setServerError("");
    const parsed = googleSchema.safeParse(values);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) =>
        googleForm.setError(issue.path[0] as "fullName" | "email", {
          message: issue.message,
        }),
      );
      return;
    }
    setSubmitting(true);
    try {
      await loginWithGoogle({
        email: parsed.data.email,
        fullName: parsed.data.fullName,
        preferredLanguage: lang,
      });
      setGoogleOpen(false);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Google Sign-In thất bại");
    } finally {
      setSubmitting(false);
    }
  });

  async function quickDemoLogin(email: string) {
    setServerError("");
    setSubmitting(true);
    try {
      const user = await login(email, "TeamHub@2026");
      if (user.preferred_language) setLang(user.preferred_language);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Đăng nhập demo thất bại");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Flex
      minH="100vh"
      bg="shell.canvas"
      color="shell.fg"
      align="center"
      justify="center"
      p={{ base: "4", md: "8" }}
      position="relative"
      overflow="hidden"
      fontFamily="'Inter Variable', sans-serif"
    >
      <Box
        position="absolute"
        top="-20"
        left="30%"
        boxSize="96"
        bg="#f59e0b14"
        rounded="full"
        filter="blur(80px)"
        pointerEvents="none"
      />
      <HStack position="absolute" top="5" right="6" gap="1.5">
        {(["vi", "en"] as const).map((code) => (
          <Button
            key={code}
            size="xs"
            variant="ghost"
            rounded="8px"
            bg={lang === code ? "shell.amber" : "shell.card"}
            color={lang === code ? "shell.canvas" : "shell.muted"}
            fontWeight="700"
            onClick={() => setLang(code)}
          >
            {code.toUpperCase()}
          </Button>
        ))}
      </HStack>

      <Box
        position="relative"
        w="full"
        maxW="448px"
        bg="shell.panel"
        borderWidth="1px"
        borderColor="shell.border"
        rounded="20px"
        p={{ base: "6", md: "8" }}
        shadow="2xl"
      >
        <Stack gap="6">
          <Stack gap="2" align="center" textAlign="center">
            <Flex
              fontSize="16px"
              fontWeight="800"
              letterSpacing="-0.025em"
              mb="1"
            >
              <Box bg="shell.amber" color="shell.canvas" px="2.5" py="1" roundedLeft="md">
                Team
              </Box>
              <Box
                bg="shell.canvas"
                px="2.5"
                py="1"
                borderWidth="1px"
                borderLeftWidth="0"
                borderColor="shell.border"
                roundedRight="md"
              >
                Hub
              </Box>
            </Flex>
            <Heading as="h1" fontSize="22px" fontWeight="700">
              {mode === "login" ? t("auth.loginTitle") : t("auth.registerTitle")}
            </Heading>
            <Text fontSize="13px" color="shell.muted">
              {t("auth.subtitle")}
            </Text>
          </Stack>

          {serverError && (
            <Box
              role="alert"
              p="3"
              rounded="10px"
              bg="#ef44441f"
              borderWidth="1px"
              borderColor="#ef444466"
              color="#fca5a5"
              fontSize="12px"
            >
              {serverError}
            </Box>
          )}

          {mode === "login" ? (
            <chakra.form onSubmit={handleLogin} noValidate>
              <Stack gap="3.5">
                <Field.Root invalid={Boolean(loginForm.formState.errors.email)}>
                  <Field.Label fontSize="12px">{t("auth.email")}</Field.Label>
                  <Input
                    type="email"
                    placeholder="long.hoang@sis.hust.edu.vn"
                    {...loginForm.register("email")}
                    {...inputStyle}
                  />
                  <Field.ErrorText>
                    {loginForm.formState.errors.email?.message}
                  </Field.ErrorText>
                </Field.Root>
                <Field.Root invalid={Boolean(loginForm.formState.errors.password)}>
                  <Field.Label fontSize="12px">{t("auth.password")}</Field.Label>
                  <Input
                    type="password"
                    placeholder="••••••••"
                    {...loginForm.register("password")}
                    {...inputStyle}
                  />
                  <Field.ErrorText>
                    {loginForm.formState.errors.password?.message}
                  </Field.ErrorText>
                </Field.Root>
                <Button
                  type="submit"
                  bg="shell.amber"
                  color="shell.canvas"
                  _hover={{ bg: "shell.amberHover" }}
                  rounded="12px"
                  h="42px"
                  fontWeight="700"
                  disabled={submitting}
                >
                  {t("auth.signIn")}
                </Button>
              </Stack>
            </chakra.form>
          ) : (
            <chakra.form onSubmit={handleRegister} noValidate>
              <Stack gap="3.5">
                <Field.Root invalid={Boolean(registerForm.formState.errors.fullName)}>
                  <Field.Label fontSize="12px">{t("auth.fullName")}</Field.Label>
                  <Input
                    placeholder="Nguyễn Văn A"
                    {...registerForm.register("fullName")}
                    {...inputStyle}
                  />
                  <Field.ErrorText>
                    {registerForm.formState.errors.fullName?.message}
                  </Field.ErrorText>
                </Field.Root>
                <Field.Root invalid={Boolean(registerForm.formState.errors.email)}>
                  <Field.Label fontSize="12px">{t("auth.email")}</Field.Label>
                  <Input
                    type="email"
                    placeholder="email@sis.hust.edu.vn"
                    {...registerForm.register("email")}
                    {...inputStyle}
                  />
                  <Field.ErrorText>
                    {registerForm.formState.errors.email?.message}
                  </Field.ErrorText>
                </Field.Root>
                <Field.Root invalid={Boolean(registerForm.formState.errors.password)}>
                  <Field.Label fontSize="12px">{t("auth.password")}</Field.Label>
                  <Input
                    type="password"
                    placeholder="Tối thiểu 6 ký tự"
                    {...registerForm.register("password")}
                    {...inputStyle}
                  />
                  <Field.ErrorText>
                    {registerForm.formState.errors.password?.message}
                  </Field.ErrorText>
                </Field.Root>
                <Button
                  type="submit"
                  bg="shell.amber"
                  color="shell.canvas"
                  _hover={{ bg: "shell.amberHover" }}
                  rounded="12px"
                  h="42px"
                  fontWeight="700"
                  disabled={submitting}
                >
                  {t("auth.signUp")}
                </Button>
              </Stack>
            </chakra.form>
          )}

          <Button
            type="button"
            variant="outline"
            bg="shell.card"
            borderColor="shell.border"
            color="shell.fg"
            rounded="12px"
            h="40px"
            gap="2"
            fontSize="13px"
            _hover={{ borderColor: "shell.amber" }}
            onClick={() => setGoogleOpen(true)}
            disabled={submitting}
          >
            <ShellIcon name="account_circle" size={18} />
            {t("auth.googleSignIn")}
          </Button>

          <Stack
            gap="2"
            pt="3"
            borderTopWidth="1px"
            borderColor="shell.border"
          >
            <Text fontSize="11px" color="shell.muted" textTransform="uppercase">
              {t("auth.demoQuick")} (MK: TeamHub@2026)
            </Text>
            <Flex gap="2" flexWrap="wrap">
              {DEMO_ACCOUNTS.map((acc) => (
                <Button
                  key={acc.email}
                  size="xs"
                  variant="outline"
                  bg="shell.card"
                  borderColor="shell.border"
                  color="shell.fg"
                  rounded="8px"
                  gap="1.5"
                  _hover={{ borderColor: "shell.amber" }}
                  onClick={() => void quickDemoLogin(acc.email)}
                  disabled={submitting}
                >
                  {acc.label}
                  <Badge bg="shell.amberBg" color="shell.amber" fontSize="9px">
                    {acc.role}
                  </Badge>
                </Button>
              ))}
            </Flex>
          </Stack>

          <Text textAlign="center" fontSize="12px" color="shell.muted">
            <Link
              to={mode === "login" ? "/register" : "/login"}
              style={{ color: "#ffc174", fontWeight: 600 }}
            >
              {mode === "login"
                ? t("auth.switchToRegister")
                : t("auth.switchToLogin")}
            </Link>
          </Text>
        </Stack>
      </Box>

      <Dialog.Root
        open={googleOpen}
        onOpenChange={({ open }) => setGoogleOpen(open)}
        placement="center"
      >
        <Portal>
          <Dialog.Backdrop bg="blackAlpha.800" backdropFilter="blur(4px)" />
          <Dialog.Positioner p="4">
            <Dialog.Content
              bg="shell.panel"
              color="shell.fg"
              borderWidth="1px"
              borderColor="shell.border"
              rounded="16px"
              maxW="400px"
              p="5"
            >
              <Dialog.Header p="0" mb="4">
                <Dialog.Title fontSize="16px">{t("auth.googleSignIn")}</Dialog.Title>
              </Dialog.Header>
              <Box as="form" onSubmit={handleGoogleSubmit}>
                <Stack gap="3">
                  <Field.Root invalid={Boolean(googleForm.formState.errors.fullName)}>
                    <Field.Label fontSize="12px">{t("auth.fullName")}</Field.Label>
                    <Input {...googleForm.register("fullName")} {...inputStyle} />
                    <Field.ErrorText>
                      {googleForm.formState.errors.fullName?.message}
                    </Field.ErrorText>
                  </Field.Root>
                  <Field.Root invalid={Boolean(googleForm.formState.errors.email)}>
                    <Field.Label fontSize="12px">Google Email</Field.Label>
                    <Input {...googleForm.register("email")} {...inputStyle} />
                    <Field.ErrorText>
                      {googleForm.formState.errors.email?.message}
                    </Field.ErrorText>
                  </Field.Root>
                  <HStack justify="end" gap="2" pt="2">
                    <Button variant="ghost" onClick={() => setGoogleOpen(false)}>
                      {t("common.cancel")}
                    </Button>
                    <Button
                      type="submit"
                      bg="shell.amber"
                      color="shell.canvas"
                      disabled={submitting}
                    >
                      {t("auth.signIn")}
                    </Button>
                  </HStack>
                </Stack>
              </Box>
              <Dialog.CloseTrigger asChild position="absolute" top="3" right="3">
                <CloseButton aria-label={t("common.close")} />
              </Dialog.CloseTrigger>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </Flex>
  );
}
