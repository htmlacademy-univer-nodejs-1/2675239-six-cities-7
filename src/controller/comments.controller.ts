import asyncHandler from 'express-async-handler';
import { plainToInstance } from 'class-transformer';
import { inject, injectable } from 'inversify';
import { TYPES } from '../const/tokens.js';
import { CommentRdo, CreateCommentDto } from '../dto/comment.dto.js';
import type { OfferDocument } from '../models/offer.model.js';
import { CommentService } from '../service/comment.service.js';
import { OfferService } from '../service/offer.service.js';
import { SessionService } from '../service/session.service.js';
import { ValidateDtoMiddleware } from '../middleware/validate-dto.middleware.js';
import { DocumentExistsMiddleware } from '../middleware/document-exists.middleware.js';
import { PrivateRouteMiddleware } from '../middleware/private-route.middleware.js';
import { ValidateObjectIdMiddleware } from '../middleware/validate-object-id.middleware.js';
import type { MiddlewareInterface } from '../types/middleware.interface.js';
import { Controller } from './controller.js';

@injectable()
export class CommentsController extends Controller {
  private readonly offerIdMiddleware: MiddlewareInterface;
  private readonly offerExistsMiddleware: MiddlewareInterface;
  private readonly privateRouteMiddleware: MiddlewareInterface;
  private readonly validateCreateComment = new ValidateDtoMiddleware(CreateCommentDto);

  constructor(
    @inject(TYPES.CommentService) private readonly commentService: CommentService,
    @inject(TYPES.OfferService) offerService: OfferService,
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
    this.getRoute('/offers/:offerId/comments', this.index, [
      this.offerIdMiddleware,
      this.offerExistsMiddleware,
    ]);
    this.postRoute('/offers/:offerId/comments', this.create, [
      this.offerIdMiddleware,
      this.privateRouteMiddleware,
      this.validateCreateComment,
      this.offerExistsMiddleware,
    ]);
  }

  private readonly index = asyncHandler(async (req, res) => {
    const comments = await this.commentService.findByOfferId(req.params.offerId);
    const response = comments.map((comment) => plainToInstance(CommentRdo, {
      ...comment.toObject(),
      id: comment.id,
    }, { excludeExtraneousValues: true }));
    this.ok(res, response);
  });

  private readonly create = asyncHandler(async (req, res) => {
    const offer = res.locals.offer as OfferDocument;
    const dto = req.body as CreateCommentDto;
    const comment = await this.commentService.create({
      comment: dto.comment,
      rating: dto.rating,
      author: res.locals.userId as string,
      offer: offer.id,
    });
    const response = plainToInstance(CommentRdo, {
      ...comment.toObject(),
      id: comment.id,
    }, { excludeExtraneousValues: true });
    this.created(res, response);
  });

}
