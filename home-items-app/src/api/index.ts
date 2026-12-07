// 도메인별 API 호출 모음. 응답 래퍼(ApiResponse)에서 data 를 꺼내 반환한다.
import client, { API_BASE_URL } from './client'
import type {
  ApiResponse,
  Category,
  Home,
  Item,
  ItemImage,
  ItemPayload,
  PageData,
  Room,
  StorageLocation,
  StorageTreeNode,
  Tag,
  User,
} from '@/types/api'

function unwrap<T>(res: { data: ApiResponse<T> }): T {
  return res.data.data as T
}

// ----- 인증 -----
// 로그인은 소셜(구글·카카오) 전용이라 서버 OAuth 리다이렉션으로 처리한다.
// src/services/socialAuth.ts 참고.
export const authApi = {
  async me(): Promise<User> {
    return unwrap<User>(await client.get('/users/me'))
  },
  /** 회원 탈퇴. 서버에서 모든 데이터와 사진이 지워지며 되돌릴 수 없다. */
  async deleteAccount(): Promise<void> {
    await client.delete('/users/me')
  },
}

// ----- 집 -----
export const homeApi = {
  async list(): Promise<Home[]> {
    return unwrap<Home[]>(await client.get('/homes'))
  },
  async create(name: string, description?: string): Promise<Home> {
    return unwrap<Home>(await client.post('/homes', { name, description }))
  },
  async update(id: number, name: string, description?: string): Promise<Home> {
    return unwrap<Home>(await client.put(`/homes/${id}`, { name, description }))
  },
  async remove(id: number): Promise<void> {
    await client.delete(`/homes/${id}`)
  },
}

// ----- 보관장소(방) -----
export const roomApi = {
  async listByHome(homeId: number): Promise<Room[]> {
    return unwrap<Room[]>(await client.get(`/homes/${homeId}/rooms`))
  },
  async get(id: number): Promise<Room> {
    return unwrap<Room>(await client.get(`/rooms/${id}`))
  },
  async create(homeId: number, name: string, description?: string, sortOrder = 0): Promise<Room> {
    return unwrap<Room>(
      await client.post(`/homes/${homeId}/rooms`, { name, description, sortOrder }),
    )
  },
  async update(id: number, name: string, description?: string, sortOrder = 0): Promise<Room> {
    return unwrap<Room>(await client.put(`/rooms/${id}`, { name, description, sortOrder }))
  },
  async remove(id: number): Promise<void> {
    await client.delete(`/rooms/${id}`)
  },
  /** 보관장소를 다른 보관장소 안의 수납공간으로 옮긴다. 물건과 수납공간이 함께 따라간다. */
  async moveInto(id: number, targetRoomId: number): Promise<StorageLocation> {
    return unwrap<StorageLocation>(await client.post(`/rooms/${id}/move-into`, { targetRoomId }))
  },
}

// ----- 수납공간 -----
export const storageApi = {
  async tree(roomId: number): Promise<StorageTreeNode[]> {
    return unwrap<StorageTreeNode[]>(await client.get(`/rooms/${roomId}/storage-locations`))
  },
  async create(
    roomId: number,
    name: string,
    parentId?: number | null,
    description?: string,
  ): Promise<StorageLocation> {
    return unwrap<StorageLocation>(
      await client.post(`/rooms/${roomId}/storage-locations`, { name, parentId, description }),
    )
  },
  async get(id: number): Promise<StorageLocation> {
    return unwrap<StorageLocation>(await client.get(`/storage-locations/${id}`))
  },
  async update(id: number, name: string, parentId?: number | null): Promise<StorageLocation> {
    return unwrap<StorageLocation>(await client.put(`/storage-locations/${id}`, { name, parentId }))
  },
  async remove(id: number): Promise<void> {
    await client.delete(`/storage-locations/${id}`)
  },
}

// ----- 카테고리 -----
export const categoryApi = {
  async list(): Promise<Category[]> {
    return unwrap<Category[]>(await client.get('/categories'))
  },
  async create(name: string): Promise<Category> {
    return unwrap<Category>(await client.post('/categories', { name }))
  },
  async update(id: number, name: string): Promise<Category> {
    return unwrap<Category>(await client.put(`/categories/${id}`, { name }))
  },
  async remove(id: number): Promise<void> {
    await client.delete(`/categories/${id}`)
  },
}

// ----- 태그 -----
export const tagApi = {
  async list(): Promise<Tag[]> {
    return unwrap<Tag[]>(await client.get('/tags'))
  },
  async create(name: string): Promise<Tag> {
    return unwrap<Tag>(await client.post('/tags', { name }))
  },
  async update(id: number, name: string): Promise<Tag> {
    return unwrap<Tag>(await client.put(`/tags/${id}`, { name }))
  },
  async remove(id: number): Promise<void> {
    await client.delete(`/tags/${id}`)
  },
}

/** 사진에서 읽은 값. 못 읽은 항목은 null. */
export interface LabelRead {
  name: string | null
  /** 'YYYY-MM-DD'. 제조일로 표시된 날짜는 여기에 넣지 않는다. */
  expirationDate: string | null
  /** 포장에 찍힌 날짜 글자 그대로 */
  dateText: string | null
  dateKind: 'expiry' | 'manufacture' | 'unknown'
}

// ----- 사진 읽기(AI) -----
export const visionApi = {
  /** 물건 사진에서 이름과 유통기한을 읽는다. today 는 사용자의 오늘 날짜('YYYY-MM-DD'). */
  async readLabel(file: File, today: string): Promise<LabelRead> {
    const form = new FormData()
    form.append('file', file)
    form.append('today', today)
    return unwrap<LabelRead>(
      await client.post('/vision/label', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 30000 }),
    )
  },
  /** 보상형 광고를 끝까지 본 뒤 부른다. 오늘 읽을 수 있는 횟수가 늘어난다. */
  async grantReward(): Promise<{ added: number; bonus: number }> {
    return unwrap<{ added: number; bonus: number }>(await client.post('/vision/label/reward'))
  },
}

export interface ItemSearchParams {
  keyword?: string
  homeId?: number
  roomId?: number
  storageLocationId?: number
  categoryId?: number
  tagId?: number
  /** 'YYYY-MM-DD'. 이 날짜(포함) 이전에 만료되는 물건만. 현지 날짜로 계산해 보낸다. */
  expiresBefore?: string
  sort?: 'recent' | 'name' | 'expiration' | string
  page?: number
  size?: number
}

// ----- 물건 -----
export const itemApi = {
  async search(params: ItemSearchParams): Promise<PageData<Item>> {
    // 백엔드 검색 쿼리는 snake_case
    const query: Record<string, string | number> = {}
    if (params.keyword) query.keyword = params.keyword
    if (params.homeId) query.home_id = params.homeId
    if (params.roomId) query.room_id = params.roomId
    if (params.storageLocationId) query.storage_location_id = params.storageLocationId
    if (params.categoryId) query.category_id = params.categoryId
    if (params.tagId) query.tag_id = params.tagId
    if (params.expiresBefore) query.expires_before = params.expiresBefore
    if (params.sort) query.sort = params.sort
    query.page = params.page ?? 1
    query.size = params.size ?? 20
    return unwrap<PageData<Item>>(await client.get('/items/search', { params: query }))
  },
  async list(page = 1, size = 20): Promise<PageData<Item>> {
    return unwrap<PageData<Item>>(await client.get('/items', { params: { page, size } }))
  },
  async get(id: number): Promise<Item> {
    return unwrap<Item>(await client.get(`/items/${id}`))
  },
  async create(payload: ItemPayload): Promise<Item> {
    return unwrap<Item>(await client.post('/items', payload))
  },
  async update(id: number, payload: ItemPayload): Promise<Item> {
    return unwrap<Item>(await client.put(`/items/${id}`, payload))
  },
  async remove(id: number): Promise<void> {
    await client.delete(`/items/${id}`)
  },
  async uploadImage(itemId: number, file: File): Promise<ItemImage> {
    const form = new FormData()
    form.append('file', file)
    return unwrap<ItemImage>(
      await client.post(`/items/${itemId}/images`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    )
  },
  async removeImage(itemId: number, imageId: number): Promise<void> {
    await client.delete(`/items/${itemId}/images/${imageId}`)
  },
}

// 이미지 URL 계산
// - R2/S3: 이미 절대 URL(https://...)이면 그대로 사용
// - 로컬 저장: 상대 경로(/uploads/...) 이면 API 호스트를 앞에 붙임
export function imageUrl(path: string | null): string | undefined {
  if (!path) return undefined
  if (/^https?:\/\//.test(path)) return path
  const base = API_BASE_URL.replace(/\/api\/v1$/, '')
  return `${base}${path}`
}
