import type { APIRoute } from 'astro';
import {canvases} from '../../lib/load';
import {annual} from '../../lib/annual';
export function getStaticPaths(){
 return canvases.map(({canvas:{slug}})=>({params:{slug}}));
}
export const GET:APIRoute=({params})=>Response.json(annual(params.slug!));
