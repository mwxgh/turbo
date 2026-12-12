/** Tech-news tabs of a user who has not picked any topics yet (DEV.to tags). */
export const DEFAULT_NEWS_TAGS = [
  'ai',
  'blockchain',
  'cloud',
  'data',
  'devops',
] as const

/** Topics a user may pick: the tabs stay on one row. */
export const MAX_NEWS_TAGS = 5

/** A DEV.to tag: lowercase letters and digits. */
export const NEWS_TAG_PATTERN = /^[a-z0-9]{1,30}$/

/** VnExpress RSS feeds (slug → tab label), in tab order; the first is the default. */
export const VNEXPRESS_CATEGORIES = {
  'tin-moi-nhat': 'Mới nhất',
  'tin-noi-bat': 'Nổi bật',
  'tin-xem-nhieu': 'Xem nhiều',
  'thoi-su': 'Thời sự',
  'the-gioi': 'Thế giới',
  'kinh-doanh': 'Kinh doanh',
  'bat-dong-san': 'Bất động sản',
  'khoa-hoc-cong-nghe': 'Khoa học công nghệ',
  'giai-tri': 'Giải trí',
  'the-thao': 'Thể thao',
  'phap-luat': 'Pháp luật',
  'giao-duc': 'Giáo dục',
  'suc-khoe': 'Sức khỏe',
  'gia-dinh': 'Đời sống',
  'du-lich': 'Du lịch',
  'oto-xe-may': 'Xe',
  'goc-nhin': 'Góc nhìn',
  'y-kien': 'Ý kiến',
  'tam-su': 'Tâm sự',
  'thu-gian': 'Thư giãn',
} as const

export type VnExpressCategory = keyof typeof VNEXPRESS_CATEGORIES

export const DEFAULT_VNEXPRESS_CATEGORY: VnExpressCategory = 'tin-moi-nhat'
