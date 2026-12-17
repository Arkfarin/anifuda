// Keep paths and query parameters from the API, even when using its CDN mirror.
export function imageSource(url:string){
  return url.replace(/^https:\/\/(s3?)\.anixmirai\.com\//,'https://mirror-$1.anixmirai.com/')
}
