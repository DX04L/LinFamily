import { createCozyAuth } from '../../_lib/cozy-auth.mjs';
const handle = createCozyAuth();
export const onRequest = ({request,env}) => handle(request,env);
