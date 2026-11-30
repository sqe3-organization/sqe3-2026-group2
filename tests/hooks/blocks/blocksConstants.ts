// tests/hooks/blocks/blocksConstants.ts
/**
 * Shared identifier fixtures for the Blocks module (Test Layer).
 * Centralised here to avoid redefining the same literals in every scenario file.
 */

/** Well-formed UUIDv4 that does not belong to any block in the workspace -> 404 object_not_found. */
export const UNASSIGNED_UUID = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';

/** All-zero (nil) UUID -> 404 object_not_found. */
export const NIL_UUID = '00000000-0000-0000-0000-000000000000';

/** Off-by-one identifier (31 hex chars instead of 32) -> 400 validation_error. */
export const HEX_31_CHAR = 'f47ac10b58cc4372a5670e02b2c3d47';
