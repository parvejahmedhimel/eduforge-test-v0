import { useAuth } from "@/hooks/useAuth";
import BanDialog from "./BanDialog";

const BanDialogWrapper = () => {
  const { showBanDialog, banInfo, closeBanDialog } = useAuth();

  return (
    <BanDialog
      open={showBanDialog}
      onClose={closeBanDialog}
      banReason={banInfo?.reason || null}
      courseName={banInfo?.courseName}
    />
  );
};

export default BanDialogWrapper;
