/** Shaka registers schemes globally, while each streaming deck owns its requests. */
export function createRequestRouter<Request extends object, Args extends unknown[], Result>(
  fallback: (...args: Args) => Result,
  requestFromArgs: (...args: Args) => Request,
) {
  const owners = new WeakMap<Request, (...args: Args) => Result>();
  return {
    bind(request: Request, handler: (...args: Args) => Result) {
      owners.set(request, handler);
    },
    route(...args: Args): Result {
      return (owners.get(requestFromArgs(...args)) ?? fallback)(...args);
    },
  };
}
