import { Link } from 'react-router-dom';
import { Grid, Note, Product, useApi } from '../lib';

export default function Wishlist() {
  const { data, error } = useApi<Product[]>('/wishlist');
  return (
    <section className="wrap"><h1 className="title">Wishlist</h1>
      {data ? <Grid items={data} /> : <><Note text={error ?? 'Loading…'} />{error && <p className="text-center"><Link to="/account" className="btn">Log in</Link></p>}</>}
    </section>
  );
}
