export const PUBLISH_INCOMPLETE_MESSAGE =
  'Add a title, city, area and a price above zero before publishing.'
export const SAVE_ERROR_MESSAGE = "Couldn't save. Check your connection and try again."
export const VIDEO_SAVE_ERROR_MESSAGE =
  "The video didn't save correctly. Check the link and save again."
export const STATUS_ERROR_MESSAGE = "Couldn't update status. Check your connection and try again."
export const DELETE_STATUS_ERROR =
  'Only draft or archived listings can be deleted. Archive this listing first.'
export const DELETE_ERROR = "Couldn't delete the listing. Check your connection and try again."
export const INQUIRY_COUNT_ERROR =
  "Couldn't count linked inquiries. Check your connection and try again."

type DatabaseError = {
  code?: string | null
  message?: string | null
}

export function propertyErrorMessage(error: unknown, fallback: string): string {
  if (typeof error !== 'object' || error === null) return fallback
  const { code, message } = error as DatabaseError
  if (String(code) === '23514' && (message ?? '').includes('properties_active_complete_check')) {
    return PUBLISH_INCOMPLETE_MESSAGE
  }
  return fallback
}
