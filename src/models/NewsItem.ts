export interface NewsItem {
  id: string
  title: string
  body: string
  date: string
  createdBy: string
  authorName: string
  createdAt: Date
  updatedAt?: Date
}

export interface NewsItemInput {
  title: string
  body: string
  date: string
  authorName: string
}
