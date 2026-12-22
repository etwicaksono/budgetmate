/**
 * Account cards section of the Dashboard page, extracted verbatim from
 * `app/(app)/dashboard/page.tsx`. A plain render function (called in place,
 * not mounted as a component) so the React tree keeps its previous shape; the
 * page owns the accounts, the loading state and the navigation/modal handlers.
 */

import { Col, Row } from 'react-bootstrap';
import { FaPencilAlt } from 'react-icons/fa';
import { AccountCard, AddAccountCard } from '@/components/dashboard/AccountCard';
import { CardSkeleton } from '@/components/Loading';
import type { Account } from '@/services/accountService';
import { getDashboardAccountIconComponent } from '@/utils/iconUtils';

interface DashboardAccountCardsProps {
  accounts: Account[];
  accountsLoading: boolean;
  onOpenAccount: (account: Account) => void;
  onEditAccount: (account: Account) => void;
  onAddAccount: () => void;
}

export function renderDashboardAccountCards({
  accounts,
  accountsLoading,
  onOpenAccount,
  onEditAccount,
  onAddAccount,
}: DashboardAccountCardsProps) {
  return (
    <section className="mb-5">
      <Row className="g-1">
        {accountsLoading ? (
          <>
            {[1, 2, 3, 4].map((i) => (
              <Col key={i} xs={4} sm={4} md={3} lg={2}>
                <CardSkeleton />
              </Col>
            ))}
          </>
        ) : (
          <>
            {accounts.map((account) => (
              <Col key={account.id} xs={4} sm={4} md={3} lg={2}>
                <div
                  style={{ position: 'relative' }}
                  onMouseEnter={(e) => {
                    const editBtn = e.currentTarget.querySelector('.edit-account-btn');
                    if (editBtn) {
                      (editBtn as HTMLElement).style.opacity = '1';
                    }
                  }}
                  onMouseLeave={(e) => {
                    const editBtn = e.currentTarget.querySelector('.edit-account-btn');
                    if (editBtn) {
                      (editBtn as HTMLElement).style.opacity = '0';
                    }
                  }}
                >
                  <AccountCard
                    name={account.name}
                    balance={account.current_balance}
                    color={account.color}
                    icon={getDashboardAccountIconComponent(account.icon)}
                    onClick={() => onOpenAccount(account)}
                  />
                  <button
                    className="edit-account-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditAccount(account);
                    }}
                    style={{
                      position: 'absolute',
                      top: '50%',
                      right: '10px',
                      transform: 'translateY(-50%)',
                      opacity: 0,
                      transition: 'opacity 0.2s ease-in-out',
                      backgroundColor: 'rgba(255, 255, 255, 0.9)',
                      border: 'none',
                      borderRadius: '50%',
                      width: '36px',
                      height: '36px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 10,
                      padding: 0,
                    }}
                    title="Edit account"
                  >
                    <FaPencilAlt size={16} color="#333" />
                  </button>
                </div>
              </Col>
            ))}
            <Col xs={4} sm={4} md={3} lg={2}>
              <AddAccountCard onClick={onAddAccount} />
            </Col>
          </>
        )}
      </Row>
    </section>
  );
}
