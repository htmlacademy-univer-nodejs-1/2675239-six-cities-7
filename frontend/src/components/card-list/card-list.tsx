import { createAPI } from '../../api';
import { ApiRoute } from '../../const';
import type { Offer, SortName } from '../../types/types';

import { useEffect, useState } from 'react';

import { useAppDispatch, useAppSelector } from '../../hooks';
import { setSorting } from '../../store/site-process/site-process';
import Card from '../card/card';
import Map from '../map/map';
import SortingList from '../sorting-list/sorting-list';
import Spinner from '../spinner/spinner';
import { getCity, getSorting } from '../../store/site-process/selectors';
import { getIsOffersLoading, selectOffers } from '../../store/site-data/selectors';
import CardListEmpty from '../card-list-empty/card-list-empty';

const api = createAPI();

const CardList = (): JSX.Element => {
  const dispatch = useAppDispatch();
  const activeSorting = useAppSelector(getSorting);
  const activeCity = useAppSelector(getCity);
  const isOffersLoading = useAppSelector(getIsOffersLoading);
  const offers = useAppSelector(selectOffers);
  const [activeOffer, setActiveOffer] = useState<string | null>(null);

  const [selected, setSelected] = useState<Offer | null>(null);
  useEffect(() => {
    if (!activeOffer) {
      return;
    }
    let current = true;
    const timer = setTimeout(() => {
      api.get<Offer>(`${ApiRoute.Offers}/${activeOffer}`)
        .then(({ data }) => { if (current) { setSelected(data); } })
        .catch(() => { if (current) { setSelected(null); } });
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [activeOffer]);

  const isEmpty = offers.length === 0;

  const handleCardMouseEnter = (id: string) => {
    setActiveOffer(id);
  };

  const handleCardMouseLeave = () => {
    setActiveOffer(null);
  };

  const onSortingChange = (name: SortName) => {
    dispatch(setSorting(name));
  };

  if (isOffersLoading) {
    return <Spinner />;
  }

  return (
    <div className={`cities__places-container container${isEmpty ? ' cities__places-container page__main--index-empty' : ''}`}>
      {isEmpty ? <CardListEmpty city={activeCity.name} /> : (
        <section className="cities__places places">
          <h2 className="visually-hidden">Places</h2>
          <b className="places__found">{offers.length} places to stay in {activeCity.name}</b>
          <SortingList onChange={onSortingChange} activeSorting={activeSorting} />
          <div className="cities__places-list places__list tabs__content">
            {offers.map((offer) => (
              <Card
                key={offer.id}
                {...offer}
                onMouseEnter={handleCardMouseEnter}
                onMouseLeave={handleCardMouseLeave}
              />
            ))}
          </div>
        </section>)}
      <div className="cities__right-section">
        {!isEmpty && <Map locations={selected && selected.id === activeOffer ? [{ id: selected.id, ...selected.location }] : []} city={activeCity} activeOffer={activeOffer} />}
      </div>
    </div>
  );
};

export default CardList;
