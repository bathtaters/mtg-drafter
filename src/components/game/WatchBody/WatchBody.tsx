import type { ReactNode } from "react";
import type { BasicController } from "../index/basic.controller";
import { WatcherTabs } from "types/game";
import { RotoTabs } from "types/roto";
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
  "players" | "packs" | "newToast" | "onPackView" | "picks" | "clock"
> &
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
    tabs,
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
  const rotoTab =
    selectedTab === RotoTabs.pool || selectedTab === RotoTabs.picks
      ? selectedTab
      : undefined;

  return (
    <WatchBodyWrapper className={cardOptions.width}>
      <WatchBodyHeader hide={!authed}>
        <ContainerTabs
          tabs={tabs}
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

        {selectedTab === WatcherTabs.cards ||
        selectedTab === WatcherTabs.decks ||
        rotoTab ? (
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
          <GameLog {...props} isRoto={isRoto(props.game)} />
        </WatchGameLogWrapper>
      ) : rotoTab && isRoto(props.game) ? (
        <RotoViewer
          tab={rotoTab}
          game={props.game}
          players={props.players}
          packs={props.packs}
          picks={props.picks}
          clock={props.clock}
          cardOptions={cardOptions}
        />
      ) : selectedTab === WatcherTabs.cards ||
        selectedTab === WatcherTabs.decks ? (
        <PackViewer
          data={packViewData}
          boardsOnly={selectedTab === WatcherTabs.decks}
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
