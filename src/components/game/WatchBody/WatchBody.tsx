import type { ReactNode } from "react";
import type { BasicController } from "../index/basic.controller";
import { WatcherTabs, type Game } from "types/game";
import GameLog from "components/game/GameLog/GameLog";
import PackViewer from "../PackViewer/PackViewer";
import RotoViewer from "../RotoBody/RotoViewer";
import LogToolbar from "../GameLog/LogToolbar/LogToolbar";
import CardToolbar from "../CardToolbar/CardToolbar";
import ContainerTabs from "../GameBody/ContainerTabs";
import PasswordForm from "components/base/common/FormElements/PasswordForm";
import {
  WatchBodyHeader,
  WatchBodyWrapper,
  TabToolbarWrapper,
  WatchGameLogWrapper,
  ErrorContainer,
  RoundButton,
} from "./WatchBodyStyles";
import useWatchController, {
  type Props as LogWatchProps,
} from "./watch.controller";
import { getGameStatus } from "../shared/game.utils";
import { isRoto } from "../shared/roto.utils";

export type Props = Pick<
  BasicController,
  "players" | "packs" | "newToast" | "onPackView"
> &
  Partial<Pick<BasicController, "picks" | "clock">> &
  LogWatchProps & {
    clickRoundBtn?: () => void;
    children?: ReactNode;
  };

export default function WatchBody({
  children,
  clickRoundBtn,
  ...props
}: Props) {
  const {
    pickInfo,
    packViewData,
    hideTabs,
    watchDisabled,
    authed,
    message,
    login,
    logout,
    selectedTab,
    selectTab,
    cardOptions,
    setCardOptions,
  } = useWatchController(props, !children);

  return (
    <WatchBodyWrapper className={cardOptions.width}>
      <WatchBodyHeader hide={!authed}>
        <ContainerTabs
          tabs={WatcherTabs}
          selectedTab={selectedTab}
          selectTab={selectTab}
          hideTabs={hideTabs}
        />
        {clickRoundBtn && (
          <RoundButton
            onClick={clickRoundBtn}
            label={getGameStatus(props.game)}
          />
        )}

        {selectedTab === WatcherTabs.cards ? (
          <CardToolbar
            setCardOptions={setCardOptions}
            clickReload={props.reload}
            notify={props.newToast}
          />
        ) : (
          <TabToolbarWrapper clickReload={props.reload}>
            <LogToolbar {...props} gameEnded={true} logout={logout} />
          </TabToolbarWrapper>
        )}
      </WatchBodyHeader>

      {/* Body */}
      {!authed ? (
        <WatchGameLogWrapper>
          {watchDisabled ? (
            <ErrorContainer text="Observing this game has been disabled by the host." />
          ) : (
            <PasswordForm
              label="Enter Password"
              message={message}
              onSubmit={login}
              fullPage={true}
            />
          )}
        </WatchGameLogWrapper>
      ) : selectedTab === WatcherTabs.log ? (
        <WatchGameLogWrapper>
          <GameLog {...props} />
        </WatchGameLogWrapper>
      ) : selectedTab === WatcherTabs.cards && isRoto(props.game) ? (
        <RotoViewer
          game={props.game as Game}
          players={props.players}
          packs={props.packs}
          picks={props.picks ?? []}
          clock={props.clock ?? null}
          cardOptions={cardOptions}
          notify={props.newToast}
        />
      ) : selectedTab === WatcherTabs.cards ? (
        <PackViewer
          data={packViewData}
          cardOptions={cardOptions}
          pickInfo={pickInfo}
          {...props}
        />
      ) : (
        /* selectedTab === join */
        <WatchGameLogWrapper>{children}</WatchGameLogWrapper>
      )}
    </WatchBodyWrapper>
  );
}
