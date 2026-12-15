import { useI18n } from "../i18n/use-i18n.ts";
import { translate as t } from "../i18n/i18n.ts";
import { Body, Card, Heading, Label, PrimaryButton } from "./ui.tsx";

export function PlaceholderCard({
  label,
  title,
  body,
  action,
}: {
  label: string;
  title: string;
  body: string;
  action?: string;
}) {
  useI18n();
  return (
    <Card tone="primary">
      <Label>{label}</Label>
      <Heading>{title}</Heading>
      <Body>{body}</Body>
      {action ? <PrimaryButton disabled title={action} accessibilityHint={t("components.forms.placeholder.availableM1")} /> : null}
    </Card>
  );
}
