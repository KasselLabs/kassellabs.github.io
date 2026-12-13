import {
  useMemo, useState, useEffect,
} from 'react';
import kasselApi from '../kasselApi';
import { validIntroId } from '../delivery';
import OTHER_INTROS from '../contants/intros.json';

export default function useIntroData(introId, { onNotFound }) {
  const [introData, setIntroData] = useState(null);

  const intro = useMemo(() => (
    OTHER_INTROS.find((currentIntro) => currentIntro.slug === introData?.type)
  ), [introData]);

  const checkedOptionals = useMemo(() => {
    const checkedOptionalsSet = new Set(introData?.optionals);
    return intro?.optionals.filter((o) => checkedOptionalsSet.has(o.id));
  }, [intro, introData]);

  const price = useMemo(() => {
    const basePrice = intro?.price;
    return basePrice + checkedOptionals?.reduce((accumulated, current) => (
      accumulated + current.price
    ), 0);
  }, [intro, introData, checkedOptionals]);

  useEffect(() => {
    let active = true;
    if (validIntroId(introId)) {
      kasselApi.request({
        url: `/api/intro/${introId}`,
      }).then((response) => {
        if (active && response.data?.id === introId) setIntroData(response.data);
      }).catch((error) => {
        if (active && error.response?.status === 404 && onNotFound) onNotFound();
      });
    } else if (introId && onNotFound) {
      onNotFound();
    }
    return () => { active = false; };
  }, [introId]);

  return {
    intro,
    introData: introData?.id === introId ? introData : null,
    price,
  };
}
