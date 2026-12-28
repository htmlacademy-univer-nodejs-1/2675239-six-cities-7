import { CITIES, Sorting, TYPES } from '../const';

export type CityName = typeof CITIES[number];
export type Type = typeof TYPES[number];
export type SortName = keyof typeof Sorting;

export type Location = {
  latitude: number;
  longitude: number;
};

export type City = {
  name: CityName;
  location: Location;
};

export type User = {
  id: string;
  name: string;
  avatarUrl: string;
  type: 'regular' | 'pro';
  email: string;
};

export type UserAuth = Pick<User, 'email'> & { password: string };
export type UserRegister = UserAuth & Pick<User, 'name' | 'type'> & { avatar?: File };
export type CommentAuth = Pick<Comment, 'comment' | 'rating'> & Pick<Offer, 'id'>;
export type FavoriteAuth = Pick<Offer, 'id'> & { status: 1 | 0 };

export type Comment = {
  id: string;
  comment: string;
  publicationDate: string;
  rating: number;
  author: User;
};

export type NewOffer = {
  title: string;
  description: string;
  city: CityName;
  previewImage: string;
  images: string[];
  isPremium: boolean;
  type: Type;
  rooms: number;
  guests: number;
  price: number;
  goods: string[];
  location: Location;
};

export type Offer = NewOffer & {
  id: string;
  publicationDate: string;
  commentsCount: number;
  rating: number;
  isFavorite: boolean;
  author: User;
};

export type OfferSummary = Omit<Offer,
  'description' | 'images' | 'rooms' | 'guests' | 'goods' | 'location' | 'author'
>;
