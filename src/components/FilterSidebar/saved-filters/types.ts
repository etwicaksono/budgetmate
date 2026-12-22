export type RenameState = { id: string; value: string } | null;

export type SetRenameState = (state: RenameState) => void;

export type RenameFilterHandler = (id: string, name: string) => Promise<{ success: boolean; duplicateName?: boolean }>;
