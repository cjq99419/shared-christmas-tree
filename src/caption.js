const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'grapheme'}):null
export const captionLimit=10
export function captionChars(text) {
  const line=typeof text==='string'?text.replace(/[\r\n]+/g,' '):''
  return segmenter?Array.from(segmenter.segment(line),part=>part.segment):Array.from(line)
}
export const photoCaption=text=>captionChars(text).slice(0,captionLimit).join('')
