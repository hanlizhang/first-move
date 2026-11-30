import { useEffect } from "react";
import { useFirstMoveApp } from "../app-state/app-provider.tsx";
import { getOpenSession } from "../domain/sessions.ts";
import { useSounds } from "./sound-provider.tsx";

/** Reads the active workspace only; sound preferences never enter cloud snapshots. */
export function FocusSoundBridge() {
  const { localWorkspace, localWorkspaceStatus, workspaceEditable } = useFirstMoveApp();
  const { setFocusSession } = useSounds();
  const session = localWorkspaceStatus === "ready" && workspaceEditable
    ? getOpenSession(localWorkspace) : undefined;
  useEffect(() => {
    setFocusSession(session);
  }, [session, setFocusSession]);
  useEffect(() => () => setFocusSession(undefined), [setFocusSession]);
  return null;
}
