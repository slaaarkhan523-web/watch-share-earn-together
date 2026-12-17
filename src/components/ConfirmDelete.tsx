import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

/** Asks once before something is deleted for good. */
export function ConfirmDelete({ open, title, body, action = "Delete", extraAction, onCancel, onConfirm, onExtra }: { open: boolean; title: string; body: string; action?: string; extraAction?: string | undefined; onCancel: () => void; onConfirm: () => void; onExtra?: () => void }) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) onCancel(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          {extraAction && onExtra && <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={onExtra}>{extraAction}</AlertDialogAction>}
          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={onConfirm}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
