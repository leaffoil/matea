export function isObjectNotFound(response, bodyText) {
  if (response.status !== 400 && response.status !== 404) return false
  let body
  try {
    body = JSON.parse(bodyText)
  } catch {
    return false
  }
  return body?.code === 'NoSuchKey' || String(body?.statusCode) === '404'
}
