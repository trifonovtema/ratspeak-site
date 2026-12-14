import { useTranslation } from "@/shared/config/i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog.tsx";

/**
 * The "leave anyway?" question of LeaveGuard. A chunk of its own with the
 * Radix dialog: only a page that works with the board needs it.
 */
export interface LeaveQuestionProps {
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
}

const LeaveDialog = ({ open, onStay, onLeave }: LeaveQuestionProps) => {
  const { t } = useTranslation();
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onStay();
      }}
    >
      <AlertDialogContent data-testid="leave-guard">
        <AlertDialogHeader>
          <AlertDialogTitle>{t("app.leave.title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("app.leave.text")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("app.leave.stay")}</AlertDialogCancel>
          <AlertDialogAction onClick={onLeave}>
            {t("app.leave.leave")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default LeaveDialog;
