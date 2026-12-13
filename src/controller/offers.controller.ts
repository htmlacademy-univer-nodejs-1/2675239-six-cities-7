import asyncHandler from 'express-async-handler';
import { plainToInstance } from 'class-transformer';
import { inject, injectable } from 'inversify';
import { TYPES } from '../const/tokens.js';
import { OfferRdo, OfferQueryDto, PremiumOfferParamsDto } from '../dto/offer.dto.js';
import type { OfferDocument } from '../models/offer.model.js';
import { OfferService } from '../service/offer.service.js';
import { SessionService } from '../service/session.service.js';
import { UserService } from '../service/user.service.js';
import { ValidateDtoMiddleware } from '../middleware/validate-dto.middleware.js';
import { DocumentExistsMiddleware } from '../middleware/document-exists.middleware.js';
import { PrivateRouteMiddleware } from '../middleware/private-route.middleware.js';
import type { MiddlewareInterface } from '../types/middleware.interface.js';
import type { City } from '../types/offer.js';
import { ValidateObjectIdMiddleware } from '../middleware/validate-object-id.middleware.js';
import { Controller } from './controller.js';

@injectable()
export class OffersController extends Controller {
  private readonly offerIdMiddleware: MiddlewareInterface;
  private readonly offerExistsMiddleware: MiddlewareInterface;
  private readonly privateRouteMiddleware: MiddlewareInterface;
  private readonly validateOfferQuery = new ValidateDtoMiddleware(OfferQueryDto, 'query');
  private readonly validatePremiumParams = new ValidateDtoMiddleware(PremiumOfferParamsDto, 'params');

  constructor(
    @inject(TYPES.OfferService) private readonly offerService: OfferService,
    @inject(TYPES.UserService) private readonly userService: UserService,
    @inject(TYPES.SessionService) private readonly sessionService: SessionService,
    @inject(TYPES.ValidateObjectIdMiddleware) objectIdMiddleware: ValidateObjectIdMiddleware,
  ) {
    super();
    this.offerIdMiddleware = objectIdMiddleware;
    this.offerExistsMiddleware = new DocumentExistsMiddleware(
      offerService,
      (req) => req.params.offerId,
      'Offer',
      'offer',
    );
    this.privateRouteMiddleware = new PrivateRouteMiddleware(this.sessionService);
  }

  protected configureRouter(): void {
    this.getRoute('/offers', this.index, [this.validateOfferQuery]);
    this.getRoute('/offers/premium/:city', this.premium, [this.validatePremiumParams]);
    this.getRoute('/offers/favorite', this.indexFavorites, [this.privateRouteMiddleware]);
    this.postRoute('/offers/:offerId/favorite', this.addFavorite, [
      this.offerIdMiddleware,
      this.privateRouteMiddleware,
      this.offerExistsMiddleware,
    ]);
    this.deleteRoute('/offers/:offerId/favorite', this.deleteFavorite, [
      this.offerIdMiddleware,
      this.privateRouteMiddleware,
      this.offerExistsMiddleware,
    ]);
    this.getRoute('/offers/:offerId', this.show, [
      this.offerIdMiddleware,
      this.offerExistsMiddleware,
    ]);
  }

  private readonly index = asyncHandler(async (req, res) => {
    const cityQuery = req.query.city;
    const city = typeof cityQuery === 'string' ? cityQuery as City : undefined;
    const limitQuery = req.query.limit;
    const requestedLimit = typeof limitQuery === 'string' ? Number(limitQuery) : 60;
    const limit = Number.isFinite(requestedLimit) ? Math.trunc(requestedLimit) : 60;
    const offers = await this.offerService.find(limit, city);
    const userId = this.sessionService.getUserId(req);
    this.ok(res, await this.toOfferRdos(offers, userId));
  });

  private readonly premium = asyncHandler(async (req, res) => {
    const offers = await this.offerService.findPremiumByCity(req.params.city as City);
    const userId = this.sessionService.getUserId(req);
    this.ok(res, await this.toOfferRdos(offers, userId));
  });

  private readonly indexFavorites = asyncHandler(async (_req, res) => {
    const userId = res.locals.userId as string;
    const offers = await this.offerService.findFavorites(userId);
    this.ok(res, await this.toOfferRdos(offers, userId));
  });

  private readonly addFavorite = asyncHandler(async (_req, res) => {
    const offer = res.locals.offer as OfferDocument;
    const userId = res.locals.userId as string;
    await this.userService.addFavorite(userId, offer.id);
    const isFavorite = await this.isOfferFavorite(userId, offer);
    this.ok(res, this.toOfferRdo(offer, isFavorite));
  });

  private readonly deleteFavorite = asyncHandler(async (_req, res) => {
    const offer = res.locals.offer as OfferDocument;
    const userId = res.locals.userId as string;
    await this.userService.removeFavorite(userId, offer.id);
    const isFavorite = await this.isOfferFavorite(userId, offer);
    this.ok(res, this.toOfferRdo(offer, isFavorite));
  });

  private readonly show = asyncHandler(async (req, res) => {
    const offer = res.locals.offer as OfferDocument;
    const userId = this.sessionService.getUserId(req);
    const isFavorite = userId ? await this.isOfferFavorite(userId, offer) : false;
    this.ok(res, this.toOfferRdo(offer, isFavorite));
  });

  private async toOfferRdos(offers: OfferDocument[], userId?: string): Promise<OfferRdo[]> {
    const user = userId ? await this.userService.findById(userId) : null;
    const favoriteIds = new Set(user?.favoriteOffers.map((id) => id.toString()) ?? []);
    return offers.map((offer) => this.toOfferRdo(offer, favoriteIds.has(offer.id)));
  }

  private async isOfferFavorite(userId: string, offer: OfferDocument): Promise<boolean> {
    const user = await this.userService.findById(userId);
    return user?.favoriteOffers.some((favoriteId) => favoriteId.toString() === offer.id) ?? false;
  }

  private toOfferRdo(offer: OfferDocument, isFavorite: boolean): OfferRdo {
    return plainToInstance(OfferRdo, {
      ...offer.toObject(),
      id: offer.id,
      isFavorite,
    }, { excludeExtraneousValues: true });
  }
}
