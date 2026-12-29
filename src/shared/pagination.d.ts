export type PaginationItem = number | '...';
export function parsePageInput(raw: unknown, totalPages: number): number | null;
export function getPaginationItems(currentPage: number, totalPages: number): PaginationItem[];
export function scrollToListTop(element?: Element | null, offset?: number): void;
