import { relay } from '../../_lib/second-brain-relay.mjs';
export const onRequest=({request})=>relay(request);
